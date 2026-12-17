import { CoreError } from './errors';
import { failure, Result, success } from './result';
import type { createGovernance } from './governance';

export interface ScriptTaskOptions {
  scriptId: string;
  deploymentId?: string;
  params?: Record<string, string | number | boolean>;
}

interface Submittable {
  submit(): string;
}

// Separate overloads match N/task.create, which has no public union overload.
export interface TaskSource<S, M> {
  TaskType: { SCHEDULED_SCRIPT: S; MAP_REDUCE: M };
  create(options: ScriptTaskOptions & { taskType: NoInfer<S> }): Submittable;
  create(options: ScriptTaskOptions & { taskType: NoInfer<M> }): Submittable;
  checkStatus(options: { taskId: string }): { status: string | null };
}

export function createTask<S, M>(source: TaskSource<S, M>, governance?: Pick<ReturnType<typeof createGovernance>, 'hasAtLeast'>) {
  function submit(create: () => Submittable): Result<string> {
    try {
      if (governance && !governance.hasAtLeast(20)) {
        return failure(new CoreError('LOW_GOVERNANCE', 'Insufficient usage for task submission.'));
      }
      const id = create().submit();
      if (!id) return failure(new CoreError('TASK_ID_UNAVAILABLE', 'No task ID was returned.'));
      return success(id);
    } catch {
      return failure(new CoreError('TASK_SUBMIT_FAILED', 'Task submission failed.'));
    }
  }
  function status(taskId: string): Result<string | null> {
    try {
      return success(source.checkStatus({ taskId }).status);
    } catch {
      return failure(new CoreError('TASK_STATUS_FAILED', 'Task status lookup failed.'));
    }
  }
  return {
    submitScheduled: (options: ScriptTaskOptions) =>
      submit(() => source.create({ ...options, taskType: source.TaskType.SCHEDULED_SCRIPT })),
    submitMapReduce: (options: ScriptTaskOptions) =>
      submit(() => source.create({ ...options, taskType: source.TaskType.MAP_REDUCE })),
    status
  };
}
