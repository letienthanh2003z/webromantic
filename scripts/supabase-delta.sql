-- Backend-only atomic compare-and-set. Never grant this function to public clients.
CREATE OR REPLACE FUNCTION public.romantic_apply_changes(
  expected_revision bigint, next_id integer, added jsonb, updates jsonb, removed jsonb
) RETURNS TABLE(revision bigint)
LANGUAGE sql SECURITY INVOKER SET search_path = public
AS $fn$
  UPDATE public.romantic_state AS s
  SET payload = jsonb_set(jsonb_set(
    (s.payload - ARRAY(SELECT jsonb_array_elements_text(COALESCE(updates -> '_root' -> 'unset', '[]'::jsonb))))
      || COALESCE(updates -> '_root' -> 'set', '{}'::jsonb),
    '{nextId}', to_jsonb(next_id)), '{albums}',
    added || COALESCE((
      SELECT jsonb_agg(
        (entry.value - ARRAY(SELECT jsonb_array_elements_text(COALESCE(updates -> (entry.value ->> 'id') -> 'unset', '[]'::jsonb))))
        || COALESCE(updates -> (entry.value ->> 'id') -> 'set', '{}'::jsonb)
        ORDER BY entry.ordinality)
      FROM jsonb_array_elements(s.payload -> 'albums') WITH ORDINALITY AS entry(value, ordinality)
      WHERE NOT (removed @> jsonb_build_array((entry.value ->> 'id')::integer))
    ), '[]'::jsonb)),
    revision = s.revision + 1
  WHERE s.id = 1 AND s.revision = expected_revision
  RETURNING s.revision;
$fn$;
REVOKE ALL ON FUNCTION public.romantic_apply_changes(bigint,integer,jsonb,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.romantic_apply_changes(bigint,integer,jsonb,jsonb,jsonb) TO service_role;
