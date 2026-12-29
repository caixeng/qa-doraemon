-- ============================================================================
-- Migration: 031_security_hotfix.sql
-- Purpose: P0 Security & Schema Hotfix
--   1. Add `students.is_active` for soft-delete + scope `students_select` RLS
--   2. Enforce `is_active = TRUE` across all RLS helpers and `dashboard_stats`
--   3. Block self-service privilege escalation on `public.users` via trigger
--   4. Block horizontal IDOR (reassigning student_id/user_id) on `public.guardians`
--   5. Fix broken report RPCs from 016_advanced_reports_rpc.sql (use students.class_id,
--      class_teachers, valid attendance_status / fee_status ENUM values)
-- ============================================================================

-- ── 1. Soft-delete support on public.students ────────────────────────────────
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_students_is_active
  ON public.students(is_active) WHERE is_active = TRUE;

-- Admin can still SELECT all rows (required so softDelete UPDATE ... RETURNING *
-- succeeds and archived records remain inspectable/restorable); non-admin roles
-- can only read active student records.
DROP POLICY IF EXISTS students_select ON public.students;
CREATE POLICY students_select ON public.students
  FOR SELECT TO authenticated USING (
    (SELECT public.is_admin())
    OR (
      is_active = TRUE AND (
        (SELECT public.is_staff())
        OR id IN (SELECT public.get_guardian_student_ids())
        OR class_id IN (SELECT public.get_teacher_class_ids())
      )
    )
  );

-- ── 2. Enforce `is_active = TRUE` in RLS helpers & dashboard_stats ───────────
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
      AND role = 'staff'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users
  WHERE id = auth.uid()
    AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.get_teacher_class_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ct.class_id
  FROM public.class_teachers ct
  JOIN public.users u ON u.id = ct.teacher_id
  WHERE ct.teacher_id = auth.uid()
    AND u.is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.get_guardian_student_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.student_id
  FROM public.guardians g
  JOIN public.users u ON u.id = g.user_id
  WHERE g.user_id = auth.uid()
    AND u.is_active = TRUE;
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_teacher_class_ids() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_guardian_student_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_teacher_class_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_guardian_student_ids() TO authenticated;

CREATE OR REPLACE FUNCTION public.dashboard_stats(p_date DATE DEFAULT CURRENT_DATE)
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
  v_month INT := EXTRACT(MONTH FROM p_date);
  v_year INT := EXTRACT(YEAR FROM p_date);
  v_week_start DATE := date_trunc('week', p_date)::DATE;
  v_week_end DATE := v_week_start + 4;
  v_today_md TEXT := to_char(p_date, 'MM-DD');
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
      AND role IN ('admin', 'teacher', 'staff')
      AND is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_build_object(
    'total_students', (
      SELECT COUNT(*) FROM public.students
      WHERE status = 'active' AND is_active = TRUE
    ),
    'today_present', (
      SELECT COUNT(*) FROM public.attendance
      WHERE date = p_date AND status IN ('present', 'late')
    ),
    'today_absent', (
      SELECT COUNT(*) FROM public.attendance
      WHERE date = p_date AND status IN ('absent', 'sick', 'excused')
    ),
    'today_total_marked', (
      SELECT COUNT(*) FROM public.attendance WHERE date = p_date
    ),
    'month_expected', (
      SELECT COALESCE(SUM(total_amount), 0) FROM public.tuition_fees
      WHERE month = v_month AND year = v_year
    ),
    'month_paid', (
      SELECT COALESCE(SUM(paid_amount), 0) FROM public.tuition_fees
      WHERE month = v_month AND year = v_year
    ),
    'overdue_fees', (
      SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
      FROM (
        SELECT
          tf.id,
          tf.total_amount,
          tf.paid_amount,
          tf.month,
          s.full_name AS student_name,
          c.name AS class_name
        FROM public.tuition_fees tf
        JOIN public.students s ON s.id = tf.student_id
        LEFT JOIN public.classes c ON c.id = s.class_id
        WHERE tf.status = 'overdue'
          AND s.is_active = TRUE
        ORDER BY tf.due_date ASC
        LIMIT 5
      ) t
    ),
    'weekly_attendance', (
      SELECT COALESCE(json_agg(row_to_json(t) ORDER BY t.att_date), '[]'::json)
      FROM (
        SELECT
          a.date AS att_date,
          COUNT(*) FILTER (WHERE a.status IN ('present', 'late')) AS present_count,
          COUNT(*) AS total_count
        FROM public.attendance a
        WHERE a.date BETWEEN v_week_start AND v_week_end
        GROUP BY a.date
      ) t
    ),
    'birthday_students', (
      SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
      FROM (
        SELECT
          s.id,
          s.full_name,
          s.date_of_birth,
          c.name AS class_name
        FROM public.students s
        LEFT JOIN public.classes c ON c.id = s.class_id
        WHERE s.status = 'active'
          AND s.is_active = TRUE
          AND to_char(s.date_of_birth, 'MM-DD') = v_today_md
      ) t
    ),
    'medical_alerts', (
      SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
      FROM (
        SELECT
          s.id,
          s.full_name,
          s.medical_notes,
          c.name AS class_name
        FROM public.students s
        LEFT JOIN public.classes c ON c.id = s.class_id
        WHERE s.status = 'active'
          AND s.is_active = TRUE
          AND s.medical_notes IS NOT NULL
          AND s.medical_notes <> ''
        LIMIT 20
      ) t
    ),
    'unmarked_classes', (
      SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
      FROM (
        SELECT c.id, c.name
        FROM public.classes c
        WHERE c.is_active = TRUE
          AND c.id NOT IN (
            SELECT DISTINCT a.class_id FROM public.attendance a WHERE a.date = p_date
          )
      ) t
    )
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.dashboard_stats(DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_stats(DATE) TO authenticated;

-- ── 3. Block self-service privilege escalation on public.users ───────────────
CREATE OR REPLACE FUNCTION public.enforce_users_self_update_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  -- Allow privileged database/service roles and active admins
  IF current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
     OR COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role'
     OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Non-admins cannot mutate privileged account columns
  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.school_id IS DISTINCT FROM OLD.school_id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.work_status IS DISTINCT FROM OLD.work_status THEN
    RAISE EXCEPTION 'Forbidden: cannot modify privileged user attributes';
  END IF;

  -- Protect must_change_password from direct API bypass
  IF NEW.must_change_password IS DISTINCT FROM OLD.must_change_password THEN
    IF NEW.must_change_password = TRUE THEN
      RAISE EXCEPTION 'Forbidden: cannot modify must_change_password';
    END IF;

    -- Allow clearing TRUE -> FALSE only immediately after an Auth password update
    IF NOT EXISTS (
      SELECT 1 FROM auth.users au
      WHERE au.id = NEW.id
        AND au.updated_at >= NOW() - INTERVAL '5 minutes'
    ) THEN
      RAISE EXCEPTION 'Password must be updated via Auth before clearing must_change_password';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_users_self_update_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_users_self_update_guard ON public.users;
CREATE TRIGGER trg_users_self_update_guard
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_users_self_update_guard();

-- ── 4. Block horizontal IDOR on public.guardians ─────────────────────────────
CREATE OR REPLACE FUNCTION public.enforce_guardians_self_update_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
     OR COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role'
     OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.is_primary IS DISTINCT FROM OLD.is_primary THEN
    RAISE EXCEPTION 'Forbidden: cannot reassign guardian ownership';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_guardians_self_update_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guardians_self_update_guard ON public.guardians;
CREATE TRIGGER trg_guardians_self_update_guard
  BEFORE UPDATE ON public.guardians
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_guardians_self_update_guard();

-- ── 5. Fix broken report RPCs (from 016_advanced_reports_rpc.sql) ────────────
-- Replace non-existent `class_students` table & `classes.teacher_id` column,
-- and align with real ENUM values (`present`/`late`, `excused`/`sick`, `absent`,
-- and `pending` instead of `unpaid`).

CREATE OR REPLACE FUNCTION public.report_attendance(
  p_academic_year_id UUID,
  p_month INT DEFAULT NULL,
  p_class_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can generate reports';
  END IF;

  SELECT json_agg(row_to_json(t))
  FROM (
    SELECT
      c.id AS class_id,
      c.name AS class_name,
      c.grade_level,
      COUNT(DISTINCT a.student_id) AS total_students,
      COUNT(*) FILTER (WHERE a.status IN ('present', 'late')) AS present_count,
      COUNT(*) FILTER (WHERE a.status IN ('excused', 'sick')) AS excused_count,
      COUNT(*) FILTER (WHERE a.status = 'absent') AS unexcused_count,
      COUNT(*) AS total_records,
      ROUND(
        COUNT(*) FILTER (WHERE a.status IN ('present', 'late'))::NUMERIC /
        NULLIF(COUNT(*), 0) * 100, 1
      ) AS attendance_rate
    FROM public.attendance a
    JOIN public.students s ON s.id = a.student_id
    JOIN public.classes c ON c.id = COALESCE(a.class_id, s.class_id)
    WHERE c.academic_year_id = p_academic_year_id
      AND s.is_active = TRUE
      AND (p_month IS NULL OR EXTRACT(MONTH FROM a.date) = p_month)
      AND (p_class_id IS NULL OR c.id = p_class_id)
    GROUP BY c.id, c.name, c.grade_level
    ORDER BY c.grade_level, c.name
  ) t INTO result;

  RETURN COALESCE(result, '[]'::json);
END;
$$;

CREATE OR REPLACE FUNCTION public.report_finance(
  p_academic_year_id UUID,
  p_month INT DEFAULT NULL,
  p_class_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can generate reports';
  END IF;

  SELECT json_agg(row_to_json(t))
  FROM (
    SELECT
      c.id AS class_id,
      c.name AS class_name,
      c.grade_level,
      COUNT(DISTINCT tf.student_id) AS total_students,
      COALESCE(SUM(tf.total_amount), 0) AS total_expected,
      COALESCE(SUM(tf.paid_amount), 0) AS total_paid,
      COALESCE(SUM(tf.total_amount) - SUM(tf.paid_amount), 0) AS total_remaining,
      COUNT(*) FILTER (WHERE tf.status = 'paid') AS paid_count,
      COUNT(*) FILTER (WHERE tf.status = 'pending') AS unpaid_count,
      COUNT(*) FILTER (WHERE tf.status = 'overdue') AS overdue_count,
      COUNT(*) FILTER (WHERE tf.status = 'partial') AS partial_count,
      ROUND(
        SUM(tf.paid_amount)::NUMERIC /
        NULLIF(SUM(tf.total_amount), 0) * 100, 1
      ) AS collection_rate
    FROM public.tuition_fees tf
    JOIN public.students s ON s.id = tf.student_id
    JOIN public.classes c ON c.id = s.class_id
    WHERE tf.academic_year_id = p_academic_year_id
      AND s.is_active = TRUE
      AND (p_month IS NULL OR tf.month = p_month)
      AND (p_class_id IS NULL OR c.id = p_class_id)
    GROUP BY c.id, c.name, c.grade_level
    ORDER BY c.grade_level, c.name
  ) t INTO result;

  RETURN COALESCE(result, '[]'::json);
END;
$$;

CREATE OR REPLACE FUNCTION public.report_students_summary(
  p_academic_year_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can generate reports';
  END IF;

  SELECT json_build_object(
    'by_grade', (
      SELECT COALESCE(json_agg(row_to_json(g)), '[]'::json)
      FROM (
        SELECT
          c.grade_level,
          COUNT(DISTINCT s.id) AS total,
          COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'active') AS active,
          COUNT(DISTINCT s.id) FILTER (WHERE s.gender = 'male') AS male,
          COUNT(DISTINCT s.id) FILTER (WHERE s.gender = 'female') AS female
        FROM public.classes c
        JOIN public.students s ON s.class_id = c.id AND s.is_active = TRUE
        WHERE c.academic_year_id = p_academic_year_id
        GROUP BY c.grade_level
        ORDER BY c.grade_level
      ) g
    ),
    'by_class', (
      SELECT COALESCE(json_agg(row_to_json(cl)), '[]'::json)
      FROM (
        SELECT
          c.id AS class_id,
          c.name AS class_name,
          c.grade_level,
          (
            SELECT u.full_name
            FROM public.class_teachers ct
            JOIN public.users u ON u.id = ct.teacher_id
            WHERE ct.class_id = c.id
            ORDER BY ct.is_homeroom DESC, ct.assigned_date ASC
            LIMIT 1
          ) AS teacher_name,
          COUNT(DISTINCT s.id) AS total,
          COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'active') AS active
        FROM public.classes c
        LEFT JOIN public.students s ON s.class_id = c.id AND s.is_active = TRUE
        WHERE c.academic_year_id = p_academic_year_id
        GROUP BY c.id, c.name, c.grade_level
        ORDER BY c.grade_level, c.name
      ) cl
    ),
    'total_active', (
      SELECT COUNT(DISTINCT s.id)
      FROM public.classes c
      JOIN public.students s ON s.class_id = c.id AND s.is_active = TRUE
      WHERE c.academic_year_id = p_academic_year_id
        AND s.status = 'active'
    )
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.report_attendance(UUID, INT, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.report_finance(UUID, INT, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.report_students_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_attendance(UUID, INT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_finance(UUID, INT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_students_summary(UUID) TO authenticated;
