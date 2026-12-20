/**
 * SQL that is true when the user in `userIdColumn` is an approved (active) worker of some
 * company, or of one company when `employerIdParam` names a query parameter holding its
 * ID. Used by the employer job seeker list and the admin company filter, so both agree on
 * who counts as a company's own person.
 */
export function isActiveMemberSql(
  userIdColumn: string,
  employerIdParam?: string,
): string {
  const oneCompany = employerIdParam ? ` AND em.employer_id = :${employerIdParam}` : '';
  return `EXISTS (SELECT 1 FROM employer_members em WHERE em.user_id = ${userIdColumn} AND em.status = 'active'${oneCompany})`;
}
