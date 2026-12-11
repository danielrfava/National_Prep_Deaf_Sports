const PAGE_SIZE = 1000;
const MAX_PARALLEL_PAGES = 4;

export async function fetchSchoolArchiveRows(client, schoolId, columns) {
  async function fetchPage(offset, includeCount = false) {
    const { data, error, count } = await client
      .from("raw_stat_rows")
      .select(columns, includeCount ? { count: "exact" } : undefined)
      .eq("school_id", schoolId)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    return { rows: data ?? [], count };
  }

  const { rows: firstRows, count } = await fetchPage(0, true);
  const rows = [...firstRows];
  if (firstRows.length < PAGE_SIZE) return rows;

  if (!Number.isSafeInteger(count) || count < firstRows.length) {
    for (let offset = PAGE_SIZE; ; offset += PAGE_SIZE) {
      const next = await fetchPage(offset);
      rows.push(...next.rows);
      if (next.rows.length < PAGE_SIZE) return rows;
    }
  }

  for (let start = PAGE_SIZE; start < count; start += PAGE_SIZE * MAX_PARALLEL_PAGES) {
    const batch = [];
    for (let offset = start; offset < count && batch.length < MAX_PARALLEL_PAGES; offset += PAGE_SIZE) {
      batch.push(fetchPage(offset));
    }
    // Promise.all preserves the database ordering across page boundaries.
    for (const page of await Promise.all(batch)) rows.push(...page.rows);
  }
  return rows;
}
