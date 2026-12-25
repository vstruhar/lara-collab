import type { Task as TaskRecord, TaskGroup, Board } from '@/types';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTaskFilters from '@/hooks/useTaskFilters';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { usePage } from '@inertiajs/react';
import { ActionIcon, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
  IconChevronDown,
  IconChevronsDown,
  IconChevronsUp,
  IconGripVertical,
  IconPlus,
} from '@tabler/icons-react';
import LoadMoreTasks from './LoadMoreTasks';
import CreateTasksGroupModal from './Modals/CreateTasksGroupModal';
import Task from './Task';
import TaskGroupActions from './TaskGroupActions';
import classes from './css/TaskList.module.css';

function ListGroup({
  group,
  index,
  tasks,
  remaining,
  collapsed,
  toggle,
}: {
  group: TaskGroup;
  index: number;
  tasks: TaskRecord[];
  remaining: number;
  collapsed: boolean;
  toggle: () => void;
}) {
  const openCreateTask = useTaskDrawerStore(state => state.openCreateTask);
  const canMove = can('reorder task group');
  return (
    <Draggable
      draggableId={String(group.id)}
      index={index}
      isDragDisabled={!canMove}
    >
      {(drag, state) => (
        <section
          ref={drag.innerRef}
          {...drag.draggableProps}
          className={classes.group}
          data-dragging={state.isDragging}
          aria-label={group.name}
        >
          <div className={classes.heading}>
            {canMove && (
              <div
                {...drag.dragHandleProps}
                className={classes.handle}
                aria-label={`Move ${group.name}`}
              >
                <IconGripVertical size={17} />
              </div>
            )}
            <UnstyledButton
              className={classes.toggle}
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${group.name}`}
            >
              <IconChevronDown size={16} />
              {group.color && (
                <span
                  className={classes.dot}
                  style={{ backgroundColor: group.color }}
                />
              )}
              <Text
                component='span'
                fw={700}
                size='sm'
                truncate
                title={group.name}
              >
                {group.name}
              </Text>
              <span className={classes.count}>{tasks.length + remaining}</span>
            </UnstyledButton>
            {can('create task') && (
              <Tooltip
                label='Add task'
                openDelay={450}
              >
                <ActionIcon
                  aria-label={`Add task to ${group.name}`}
                  variant='subtle'
                  color='gray'
                  c='var(--secondary)'
                  onClick={() => {
                    if (collapsed) toggle();
                    openCreateTask(group.id);
                  }}
                >
                  <IconPlus size={17} />
                </ActionIcon>
              </Tooltip>
            )}
            <TaskGroupActions group={group} />
          </div>
          <Droppable
            droppableId={`group-${group.id}-tasks`}
            type='task'
          >
            {(drop, snapshot) => (
              <div
                ref={drop.innerRef}
                {...drop.droppableProps}
                className={classes.target}
                data-collapsed={collapsed}
                data-over={snapshot.isDraggingOver}
              >
                {!collapsed && !tasks.length && !remaining && (
                  <div className={classes.empty}>
                    <span>No tasks yet</span>
                    <span>Drop task here</span>
                  </div>
                )}
                {!collapsed &&
                  tasks.map((task, i) => (
                    <Task
                      key={task.id}
                      task={task}
                      index={i}
                    />
                  ))}
                {drop.placeholder}
              </div>
            )}
          </Droppable>
          {!collapsed && remaining > 0 && (
            <LoadMoreTasks
              group={group}
              tasks={tasks}
              remaining={remaining}
            />
          )}
        </section>
      )}
    </Draggable>
  );
}

export default function TaskList({
  groups,
  tasks,
  remaining,
}: {
  groups: TaskGroup[];
  tasks: Record<number, TaskRecord[]>;
  remaining: Record<number, number>;
}) {
  const { auth, project } = usePage<Board>().props;
  const [collapsed, setCollapsed] = useLocalStorage<number[]>({
    key: `collapsed-task-groups:${auth.user!.id}:${project.id}`,
    defaultValue: [],
    getInitialValueInEffect: false,
  });
  const { prioritySort, sortHighToLow, sortLowToHigh, clearPrioritySort, filters } =
    useTaskFilters();
  const count = groups.reduce(
    (sum, group) => sum + (tasks[group.id]?.length ?? 0) + (remaining[group.id] ?? 0),
    0
  );
  const visibleIds = groups.map(group => group.id);
  const allClosed = visibleIds.every(id => collapsed.includes(id));
  const toggleLabel = allClosed ? 'Expand all groups' : 'Collapse all groups';
  const ToggleIcon = allClosed ? IconChevronsDown : IconChevronsUp;
  const {
    icon: SortIcon,
    action: sort,
    label: sortLabel,
  } = {
    asc: { icon: IconArrowDown, action: sortLowToHigh, label: 'Sort low to high' },
    desc: { icon: IconArrowUp, action: clearPrioritySort, label: 'Clear priority sort' },
    none: { icon: IconArrowsSort, action: sortHighToLow, label: 'Sort high to low' },
  }[prioritySort ?? 'none'];

  const addGroup = can('create task group') && (
    <Tooltip
      label='Add group'
      openDelay={450}
    >
      <UnstyledButton
        className={classes.addGroup}
        aria-label='Add group'
        onClick={CreateTasksGroupModal}
      >
        <IconPlus size={17} />
        <span>Add group</span>
      </UnstyledButton>
    </Tooltip>
  );

  function toggleAll() {
    const hidden = collapsed.filter(id => !visibleIds.includes(id));
    setCollapsed(allClosed ? hidden : [...hidden, ...visibleIds]);
  }

  function toggle(id: number) {
    setCollapsed(ids => (ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]));
  }

  return (
    <div className={classes.list}>
      {groups.length ? (
        <div className={classes.columns}>
          <div className={classes.summary}>
            <Tooltip
              label={toggleLabel}
              openDelay={350}
            >
              <ActionIcon
                variant='subtle'
                color='gray'
                c='var(--secondary)'
                aria-label={toggleLabel}
                onClick={toggleAll}
              >
                <ToggleIcon size={17} />
              </ActionIcon>
            </Tooltip>
            {filters.status === 'completed' ? 'Completed tasks' : 'Tasks'}{' '}
            <span className={classes.total}>{count}</span>
          </div>
          <Tooltip label={sortLabel}>
            <UnstyledButton
              className={classes.sort}
              aria-label={sortLabel}
              onClick={sort}
              data-sorted={!!prioritySort}
            >
              Priority <SortIcon size={15} />
            </UnstyledButton>
          </Tooltip>
          <span className={classes.due}>Due date</span>
          <span className={classes.assignee}>Assignee</span>
          {addGroup}
        </div>
      ) : (
        addGroup && <div className={classes.columns}>{addGroup}</div>
      )}
      <Droppable
        droppableId='groups'
        direction='vertical'
        type='group'
      >
        {provided => (
          <div
            {...provided.droppableProps}
            ref={provided.innerRef}
          >
            {groups.map((group, index) => (
              <ListGroup
                key={group.id}
                group={group}
                index={index}
                tasks={tasks[group.id] || []}
                remaining={remaining[group.id] ?? 0}
                collapsed={collapsed.includes(group.id)}
                toggle={() => toggle(group.id)}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
      {!groups.length && !addGroup && (
        <Text
          ta='center'
          py='xl'
          c='dimmed'
        >
          No tasks yet
        </Text>
      )}
    </div>
  );
}
