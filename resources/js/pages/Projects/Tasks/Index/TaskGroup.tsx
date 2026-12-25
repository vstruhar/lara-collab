import type { Task as TaskRecord, TaskGroup as GroupRecord } from '@/types';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { ActionIcon, Flex, Group, Text, Tooltip, rem } from '@mantine/core';
import { IconGripVertical, IconPlus } from '@tabler/icons-react';
import LoadMoreTasks from './LoadMoreTasks';
import Task from './Task';
import TaskGroupActions from './TaskGroupActions';
import classes from './css/TaskGroup.module.css';

export default function TaskGroup({
  group,
  tasks,
  remaining,
  ...props
}: {
  group: GroupRecord;
  tasks: TaskRecord[];
  remaining: number;
  index: number;
}) {
  const { openCreateTask } = useTaskDrawerStore();

  return (
    <Draggable
      isDragDisabled={!can('reorder task group')}
      draggableId={group.id.toString()}
      {...props}
    >
      {(provided, snapshot) => (
        <div
          {...provided.draggableProps}
          className={classes.row}
          data-dragging={snapshot.isDragging}
          ref={provided.innerRef}
        >
          <div
            className={classes.group}
            data-has-tasks={tasks.length > 0}
            style={group.color ? { '--group-color': group.color } : undefined}
            data-colored={group.color ? true : undefined}
          >
            <Group
              className={classes.heading}
              gap={8}
              wrap='nowrap'
              miw={0}
            >
              <div
                {...provided.dragHandleProps}
                aria-label={`Move ${group.name}`}
                className={classes.dragHandle}
              >
                <IconGripVertical
                  style={{
                    width: rem(18),
                    height: rem(18),
                    display:
                      can('reorder task group') && !route().params.archived ? 'inline' : 'none',
                  }}
                  stroke={1.5}
                />
              </div>
              <Text
                title={group.name}
                className={classes.title}
                size='md'
                fw={600}
                truncate
              >
                {group.name}
              </Text>
              <Text
                className={classes.count}
                size='xs'
                c='dimmed'
                fw={600}
              >
                {tasks.length + remaining}
              </Text>
              <TaskGroupActions
                group={group}
                className={classes.actions}
              />
            </Group>
            {!route().params.archived && can('create task') && (
              <Tooltip
                label='Add task'
                openDelay={1000}
                withArrow
              >
                <ActionIcon
                  aria-label={`Add task to ${group.name}`}
                  variant='light'
                  size='md'
                  radius='sm'
                  onClick={() => openCreateTask(group.id)}
                >
                  <IconPlus
                    style={{ width: rem(18), height: rem(18) }}
                    stroke={2}
                  />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
          <Droppable
            droppableId={`group-${group.id}-tasks`}
            type='task'
          >
            {(provided, snapshot) => (
              <Flex
                direction='column'
                gap={0}
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={classes.cards}
                data-over={snapshot.isDraggingOver}
              >
                {tasks.map((task, index) => (
                  <Task
                    key={task.id}
                    task={task}
                    index={index}
                  />
                ))}
                {provided.placeholder}
                {remaining > 0 && (
                  <LoadMoreTasks
                    group={group}
                    tasks={tasks}
                    remaining={remaining}
                  />
                )}
                {!tasks.length && !remaining && !snapshot.isDraggingOver && (
                  <div className={classes.empty}>No tasks</div>
                )}
              </Flex>
            )}
          </Droppable>
        </div>
      )}
    </Draggable>
  );
}
