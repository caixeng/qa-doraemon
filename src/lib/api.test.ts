import { describe, it, expect, vi } from 'vitest';
import { applyFilters, sanitizePostgrestSearch } from './api';

function createMockQuery() {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    eq: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'eq', args });
      return builder;
    }),
    is: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'is', args });
      return builder;
    }),
    in: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'in', args });
      return builder;
    }),
    gte: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'gte', args });
      return builder;
    }),
    lte: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'lte', args });
      return builder;
    }),
    or: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'or', args });
      return builder;
    }),
  };
  return { builder, calls };
}

describe('sanitizePostgrestSearch', () => {
  it('preserves Vietnamese diacritics, emails, and dots', () => {
    expect(sanitizePostgrestSearch('  Nguyễn Thị Lan  ')).toBe('Nguyễn Thị Lan');
    expect(sanitizePostgrestSearch('admin@doraemon.edu.vn')).toBe('admin@doraemon.edu.vn');
  });

  it('strips PostgREST .or() control characters (commas, parens, quotes, backslashes)', () => {
    expect(sanitizePostgrestSearch('an,role.eq.admin')).toBe('an role.eq.admin');
    expect(sanitizePostgrestSearch('test),id.neq.(0)"\\')).toBe('test id.neq. 0');
  });

  it('returns empty string when input only contains control characters or spaces', () => {
    expect(sanitizePostgrestSearch(' ,()""\\ ')).toBe('');
  });
});

describe('applyFilters', () => {
  it('converts legacy in.(a,b,c) string filters into query.in()', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, {
      filters: { student_id: 'in.(uuid-1,uuid-2, uuid-3)' },
    });

    expect(builder.in).toHaveBeenCalledWith('student_id', ['uuid-1', 'uuid-2', 'uuid-3']);
    expect(builder.eq).not.toHaveBeenCalled();
  });

  it('supports native array filters via query.in()', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, {
      filters: { id: ['t-1', 't-2'] },
    });

    expect(builder.in).toHaveBeenCalledWith('id', ['t-1', 't-2']);
  });

  it('uses query.is() for null and query.eq() for scalar values', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, {
      filters: {
        class_id: null,
        status: 'active',
        month: 6,
      },
    });

    expect(builder.is).toHaveBeenCalledWith('class_id', null);
    expect(builder.eq).toHaveBeenCalledWith('status', 'active');
    expect(builder.eq).toHaveBeenCalledWith('month', 6);
  });

  it('applies dateRange with gte and lte', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, {
      dateRange: { column: 'date', from: '2026-07-01', to: '2026-07-31' },
    });

    expect(builder.gte).toHaveBeenCalledWith('date', '2026-07-01');
    expect(builder.lte).toHaveBeenCalledWith('date', '2026-07-31');
  });

  it('sanitizes search input before passing to query.or()', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, { search: 'An,role.eq.admin' }, 'students');

    expect(builder.or).toHaveBeenCalledWith(
      'full_name.ilike.%An role.eq.admin%,student_code.ilike.%An role.eq.admin%',
    );
  });

  it('skips query.or() when sanitized search becomes empty', () => {
    const { builder } = createMockQuery();
    applyFilters(builder, { search: ',,()' }, 'students');

    expect(builder.or).not.toHaveBeenCalled();
  });
});
