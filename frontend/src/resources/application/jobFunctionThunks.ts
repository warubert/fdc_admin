import type {
  JobFunction,
  JobFunctionInput,
  ResourceStatus,
  ResourceStatusFilter,
} from '../domain/resource'
import { RESOURCE_PAGE_SIZE, resourcePageOffset } from '../domain/resourcesPagination'
import { loadIndexPages, type ResourceIndex } from './indexPages'
import { createJobFunctionThunk } from './resourcesThunk'

export const loadJobFunctionPage = createJobFunctionThunk<
  JobFunction[],
  { page: number; status: ResourceStatusFilter }
>('resources/jobFunctions/loadPage', ({ page, status }, extra) =>
  extra.jobFunctionGateway.list(
    { limit: RESOURCE_PAGE_SIZE, offset: resourcePageOffset(page), status },
    extra.requestScope.signal(),
  ),
)

/** Todas as funções (qualquer estado) para o formulário de colaborador. */
export const loadJobFunctionIndex = createJobFunctionThunk<ResourceIndex<JobFunction>>(
  'resources/jobFunctions/loadIndex',
  (_, extra) =>
    loadIndexPages((page) => extra.jobFunctionGateway.list(page, extra.requestScope.signal())),
)

export const createJobFunction = createJobFunctionThunk<JobFunction, JobFunctionInput>(
  'resources/jobFunctions/create',
  (input, extra) => extra.jobFunctionGateway.create(input),
)

export const updateJobFunction = createJobFunctionThunk<
  JobFunction,
  { id: string; input: JobFunctionInput }
>('resources/jobFunctions/update', ({ id, input }, extra) =>
  extra.jobFunctionGateway.update(id, input),
)

export const setJobFunctionStatus = createJobFunctionThunk<
  JobFunction,
  { id: string; status: ResourceStatus }
>('resources/jobFunctions/setStatus', ({ id, status }, extra) =>
  extra.jobFunctionGateway.setStatus(id, status),
)
