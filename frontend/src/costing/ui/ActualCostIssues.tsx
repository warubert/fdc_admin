import Link from 'next/link'
import { issueText, type ActualCostIssue, type ReferenceNames } from '../domain/actualCost'
import { COSTS_OVERHEAD_PATH } from './costingRoute'
import { COSTING_LINK_CLASS, COSTING_WARNING_CLASS } from './costingStyles'

/** Pendências do custo real (research R11), uma por origem; ids nunca aparecem. */
export function ActualCostIssues({
  issues,
  names,
}: {
  issues: readonly ActualCostIssue[]
  names: ReferenceNames
}) {
  const unique = new Map(issues.map((issue) => [`${issue.code}|${issue.sourceId}`, issue]))
  return (
    <ul aria-label="Pendências" className={`${COSTING_WARNING_CLASS} m-0 flex flex-col gap-1`}>
      {[...unique].map(([key, issue]) => (
        <li key={key}>
          <span>{issueText(issue, names)}</span>
          {issue.code === 'overhead_rate_missing' && (
            <>
              {' '}
              <Link href={COSTS_OVERHEAD_PATH} className={COSTING_LINK_CLASS}>
                Taxa de overhead
              </Link>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
