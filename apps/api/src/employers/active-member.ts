/**
 * SQL that is true when the user in `userIdColumn` is an approved (active) worker of some
 * company. Used by the employer job seeker list and the admin company filter, so both
 * agree on who counts as a company's own person.
 */
export function isActiveMemberSql(userIdColumn: string): string {
  return `EXISTS (SELECT 1 FROM employer_members em WHERE em.user_id = ${userIdColumn} AND em.status = 'active')`;
}
