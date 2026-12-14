import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { ActionIcon, Flex, Group, Text, Tooltip, rem } from '@mantine/core';
import { IconGripVertical, IconPlus } from '@tabler/icons-react';
import Task from './Task';
import TaskGroupActions from './TaskGroupActions';
import classes from './css/TaskGroup.module.css';

export default function TaskGroup({ group, tasks, ...props }) {
  const { openCreateTask } = useTaskDrawerStore();

  return (
    <Draggable
      isDragDisabled={!can('reorder task group')}
      draggableId={group.id.toString()}
      {...props}
    >
      {provided => (
        <div
          className={classes.row}
          ref={provided.innerRef}
          {...provided.draggableProps}
        >
          <div
            className={classes.group}
            data-has-tasks={tasks.length > 0}
            data-colored={group.color ? true : undefined}
            style={group.color ? { '--group-color': group.color } : undefined}
          >
            <Group
              gap={8}
              wrap='nowrap'
              miw={0}
            >
              <div
                {...provided.dragHandleProps}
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
                size='md'
                fw={600}
                truncate
              >
                {group.name}
              </Text>
              <Text
                size='xs'
                c='dimmed'
                fw={600}
              >
                {tasks.length}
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
                className={snapshot.isDraggingOver ? 'isDraggingOver' : ''}
              >
                {tasks.map((task, index) => (
                  <Task
                    key={task.id}
                    task={task}
                    index={index}
                  />
                ))}
                <div className={classes.placeholder}>{provided.placeholder}</div>
              </Flex>
            )}
          </Droppable>
        </div>
      )}
    </Draggable>
  );
}
