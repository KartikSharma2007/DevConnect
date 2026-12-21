import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Check, Trash2, Edit2, Plus, Menu } from 'lucide-react';
import { fetchProjectTasks, createTask, updateTaskStatus, deleteTask } from '../store/slices/projectSlice';

const STATUS_COLORS = {
  todo: 'border-slate-200 bg-slate-50 text-slate-600',
  in_progress: 'border-brand-light bg-brand-light text-brand-dark',
  done: 'border-green-200 bg-green-50 text-green-700',
};

const PRIORITY_COLORS = {
  low: 'border-blue-200 bg-blue-50 text-blue-600',
  medium: 'border-yellow-200 bg-yellow-50 text-yellow-600',
  high: 'border-orange-200 bg-orange-50 text-orange-600',
  urgent: 'border-red-200 bg-red-50 text-red-600',
};

const ProjectTaskBoard = () => {
  const dispatch = useDispatch();
  const { id } = useParams();
  const { project } = useSelector((state) => state.project);
  const { tasks, loading, error } = useSelector((state) => state.project);
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium',
    assigneeId: null,
  });

  const [filterStatus, setFilterStatus] = useState('all');
  const [mobileCol, setMobileCol] = useState('todo');
  const [formError, setFormError] = useState('');

  // Check if user is a member of the project
  const isProjectMember = project?.members?.some(
    member => member.user?.id === user?.id
  );

  const isProjectOwner = project?.owner?.id === user?.id;

  useEffect(() => {
    if (id && isProjectMember) {
      dispatch(fetchProjectTasks(id));
    }
  }, [dispatch, id, isProjectMember]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    try {
      dispatch(createTask({
        projectId: id,
        title: newTask.title,
        description: newTask.description,
        priority: newTask.priority,
        assignee_id: newTask.assigneeId || undefined
      }));

      // Reset form
      setNewTask({
        title: '',
        description: '',
        priority: 'medium',
        assigneeId: null,
      });
    } catch (err) {
      console.error('Error creating task:', err);
    }
  };

  const handleUpdateStatus = async (taskId, newStatus) => {
    try {
      dispatch(updateTaskStatus({
        taskId,
        status: newStatus
      }));
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        dispatch(deleteTask({
          taskId
        }));
      } catch (err) {
        console.error('Error deleting task:', err);
      }
    }
  };

  const handleAssignTask = async (taskId, assigneeId) => {
    // In a real implementation, we'd have a specific update assignee action
    // For now, we'll just update the task which will trigger a refetch
    dispatch(fetchProjectTasks(id));
  };

  const filteredTasks = tasks.filter(task => {
    if (filterStatus === 'all') return true;
    return task.status === filterStatus;
  });

  if (loading && !tasks) {
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-slate-400">
        Loading tasks...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4">
        Error loading tasks: {error}
      </div>
    );
  }

  if (!isProjectMember) {
    return (
      <div className="bg-yellow-50 border-l-4 border-yellow-500 text-yellow-700 p-4">
        You must be a member of this project to view and manage tasks.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 max-md:border-b-0 max-md:pb-0">
        <h2 className="text-lg font-bold text-slate-900 max-md:hidden">Project Task Board</h2>
        {isProjectOwner && (
          <div className="flex items-center gap-2 max-md:hidden">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1 rounded text-xs font-medium ${filterStatus === 'all' ? 'bg-brand-light text-brand-dark' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilterStatus('todo')}
              className={`px-3 py-1 rounded text-xs font-medium ${filterStatus === 'todo' ? 'bg-brand-light text-brand-dark' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              To Do
            </button>
            <button
              onClick={() => setFilterStatus('in_progress')}
              className={`px-3 py-1 rounded text-xs font-medium ${filterStatus === 'in_progress' ? 'bg-brand-light text-brand-dark' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              In Progress
            </button>
            <button
              onClick={() => setFilterStatus('done')}
              className={`px-3 py-1 rounded text-xs font-medium ${filterStatus === 'done' ? 'bg-brand-light text-brand-dark' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              Done
            </button>
          </div>
        )}
      </div>

      {/* Add Task Form (Owner only) */}
      {isProjectOwner && (
        <div className="bg-white p-4 rounded-lg border border-slate-100 mb-4">
          <h3 className="mb-3 text-lg font-bold text-slate-900">Add New Task</h3>
          <form onSubmit={handleCreateTask} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Task Title</label>
              <input
                type="text"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder="Enter task title"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-light"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description (optional)</label>
              <textarea
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                placeholder="Enter task description"
                rows="3"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-light"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 max-md:[&>div]:min-w-[8rem] max-md:[&>div]:flex-1 max-md:[&_select]:w-full">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-light"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Assignee</label>
                <select
                  value={newTask.assigneeId || ''}
                  onChange={(e) => setNewTask({ ...newTask, assigneeId: e.target.value ? parseInt(e.target.value) : null })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-light"
                >
                  <option value="">Unassigned</option>
                  {project?.members?.map(member => (
                    <option key={member.id} value={member.user?.id}>
                      {member.user?.full_name || member.user?.username}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
              disabled={!newTask.title.trim()}
            >
              {loading ? 'Adding...' : 'Add Task'}
            </button>
          </form>
        </div>
      )}

      {/* phones: one column at a time */}
      <div role="tablist" aria-label="Task status" className="flex gap-1 rounded-full bg-slate-100 p-1 md:hidden">
        {[['todo', 'To Do'], ['in_progress', 'In Progress'], ['done', 'Done']].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mobileCol === key}
            onClick={() => setMobileCol(key)}
            className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full whitespace-nowrap px-1 text-[0.78rem] font-semibold transition-colors ${
              mobileCol === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            {label}
            <span className="rounded-full bg-slate-200/80 px-1.5 text-[0.7rem] font-bold text-slate-600">
              {filteredTasks.filter((t) => t.status === key).length}
            </span>
          </button>
        ))}
      </div>

      {/* Task Board Columns */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 max-md:flex max-md:flex-col">
        {/* To Do Column */}
        <div className={`${mobileCol === 'todo' ? 'block' : 'hidden'} md:block md:border md:rounded-lg md:p-4`}>
          <div className="flex items-center justify-between mb-4 max-md:hidden">
            <h3 className="text-lg font-bold text-slate-900">To Do</h3>
            <span className="text-xs text-slate-500">{filteredTasks.filter(t => t.status === 'todo').length}</span>
          </div>
          <div className="min-h-[100px]">
            {filteredTasks.filter(task => task.status === 'todo').map(task => (
              <div key={task.id} className="mb-3 p-3 rounded-lg border border-slate-200 bg-white">
                <div className="flex justify-between items-start mb-2 max-md:flex-col max-md:gap-1.5">
                  <h4 className="font-semibold text-slate-900">{task.title}</h4>
                  <div className="flex items-center gap-2">
                    {task.assignee && (
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <span className="h-2 w-2 rounded-full bg-slate-300" />
                        <span>{task.assignee.username}</span>
                      </div>
                    )}
                    <span className={`px-2 py-0.5 rounded text-xs ${PRIORITY_COLORS[task.priority]}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>
                {task.description && (
                  <p className="text-sm text-slate-600 line-clamp-2 mb-3">{task.description}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 max-md:border-t max-md:border-slate-100 max-md:pt-2">
                  <button
                    onClick={() => handleUpdateStatus(task.id, 'in_progress')}
                    className="text-xs font-medium text-brand hover:text-brand-dark max-md:min-h-9"
                  >
                    Start Progress
                  </button>
                  {isProjectOwner && (
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-xs font-medium text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Empty state */}
            {filteredTasks.filter(task => task.status === 'todo').length === 0 && (
              <div className="flex flex-col items-center justify-center py-4 text-center">
                <p className="text-sm text-slate-400">No tasks in To Do</p>
                {formError && (
                  <p className="mt-2 text-xs text-red-600" role="alert">{formError}</p>
                )}
                {isProjectOwner && (
                  <button
                    onClick={() => setFormError('Use the form above to add a new task')}
                    className="mt-2 text-xs font-medium text-brand hover:text-brand-dark"
                  >
                    Add a task
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* In Progress Column */}
        <div className={`${mobileCol === 'in_progress' ? 'block' : 'hidden'} md:block md:border md:rounded-lg md:p-4`}>
          <div className="flex items-center justify-between mb-4 max-md:hidden">
            <h3 className="text-lg font-bold text-slate-900">In Progress</h3>
            <span className="text-xs text-slate-500">{filteredTasks.filter(t => t.status === 'in_progress').length}</span>
          </div>
          <div className="min-h-[100px]">
            {filteredTasks.filter(task => task.status === 'in_progress').map(task => (
              <div key={task.id} className="mb-3 p-3 rounded-lg border border-slate-200 bg-white">
                <div className="flex justify-between items-start mb-2 max-md:flex-col max-md:gap-1.5">
                  <h4 className="font-semibold text-slate-900">{task.title}</h4>
                  <div className="flex items-center gap-2">
                    {task.assignee && (
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <span className="h-2 w-2 rounded-full bg-slate-300" />
                        <span>{task.assignee.username}</span>
                      </div>
                    )}
                    <span className={`px-2 py-0.5 rounded text-xs ${PRIORITY_COLORS[task.priority]}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>
                {task.description && (
                  <p className="text-sm text-slate-600 line-clamp-2 mb-3">{task.description}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 max-md:border-t max-md:border-slate-100 max-md:pt-2">
                  <button
                    onClick={() => handleUpdateStatus(task.id, 'done')}
                    className="text-xs font-medium text-brand hover:text-brand-dark max-md:min-h-9"
                  >
                    Mark as Done
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(task.id, 'todo')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-700"
                  >
                    Move to To Do
                  </button>
                  {isProjectOwner && (
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-xs font-medium text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Empty state */}
            {filteredTasks.filter(task => task.status === 'in_progress').length === 0 && (
              <div className="flex flex-col items-center justify-center py-4 text-center">
                <p className="text-sm text-slate-400">No tasks in Progress</p>
              </div>
            )}
          </div>
        </div>

        {/* Done Column */}
        <div className={`${mobileCol === 'done' ? 'block' : 'hidden'} md:block md:border md:rounded-lg md:p-4`}>
          <div className="flex items-center justify-between mb-4 max-md:hidden">
            <h3 className="text-lg font-bold text-slate-900">Done</h3>
            <span className="text-xs text-slate-500">{filteredTasks.filter(t => t.status === 'done').length}</span>
          </div>
          <div className="min-h-[100px]">
            {filteredTasks.filter(task => task.status === 'done').map(task => (
              <div key={task.id} className="mb-3 p-3 rounded-lg border border-slate-200 bg-white">
                <div className="flex justify-between items-start mb-2 max-md:flex-col max-md:gap-1.5">
                  <h4 className="font-semibold text-slate-900 line-through">{task.title}</h4>
                  <div className="flex items-center gap-2">
                    {task.assignee && (
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <span className="h-2 w-2 rounded-full bg-slate-300" />
                        <span>{task.assignee.username}</span>
                      </div>
                    )}
                    <span className={`px-2 py-0.5 rounded text-xs ${PRIORITY_COLORS[task.priority]}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>
                {task.description && (
                  <p className="text-sm text-slate-600 line-clamp-2 mb-3 line-through">{task.description}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 max-md:border-t max-md:border-slate-100 max-md:pt-2">
                  <button
                    onClick={() => handleUpdateStatus(task.id, 'in_progress')}
                    className="text-xs font-medium text-brand hover:text-brand-dark max-md:min-h-9"
                  >
                    Move to In Progress
                  </button>
                  {isProjectOwner && (
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-xs font-medium text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Empty state */}
            {filteredTasks.filter(task => task.status === 'done').length === 0 && (
              <div className="flex flex-col items-center justify-center py-4 text-center">
                <p className="text-sm text-slate-400">No tasks completed</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectTaskBoard;