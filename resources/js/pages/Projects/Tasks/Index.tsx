import type { Board } from '@/types';
import type { DropResult } from '@hello-pangea/dnd';
import { EmptyResult } from '@/components/EmptyResult';
import useTaskFilters from '@/hooks/useTaskFilters';
import { useBoardLists } from '@/hooks/store/boardChanges';
import useTaskGroupsStore from '@/hooks/store/useTaskGroupsStore';
import useTasksStore from '@/hooks/store/useTasksStore';
import usePreferences from '@/hooks/usePreferences';
import useWebSockets from '@/hooks/useWebSockets';
import Layout from '@/layouts/MainLayout';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { usePage } from '@inertiajs/react';
import { useDisclosure } from '@mantine/hooks';
import { Button, Grid } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useEffect, useLayoutEffect } from 'react';
import { CreateTaskDrawer } from './Drawers/CreateTaskDrawer';
import { EditTaskDrawer } from './Drawers/EditTaskDrawer';
import ArchivedItems from './Index/Archive/ArchivedItems';
import TaskList from './Index/TaskList';
import FiltersDrawer from './Index/FiltersDrawer';
import { TaskSelection, BulkActions } from './Index/BulkActions';
import Header from './Index/Header';
import CreateTasksGroupModal from './Index/Modals/CreateTasksGroupModal';
import TaskGroup from './Index/TaskGroup';
import classes from './css/Index.module.css';

const TasksIndex = () => {
  const { props, url } = usePage<Board>();
  const { project, taskGroups, groupedTasks, remainingTasks, openedTask } = props;

  const { groups: storedGroups, setGroups, reorderGroup } = useTaskGroupsStore();
  const { tasks: storedTasks, remaining, setTasks, reorderTask, moveTask } = useTasksStore();
  const { tasks: allTasks, groups } = useBoardLists(storedTasks, storedGroups);
  const { filters, hasFilters } = useTaskFilters();
  const completed = filters.status === 'completed';
  const tasks =
    completed || filters.overdue
      ? Object.fromEntries(
          Object.entries(allTasks).map(([id, items]) => [
            id,
            items.filter(task => !!task.completed_at === completed),
          ])
        )
      : allTasks;
  const { initProjectWebSocket } = useWebSockets();
  const { tasksView } = usePreferences();

  const [filtersOpen, drawer] = useDisclosure();
  const visibleGroups = hasFilters
    ? groups.filter(group => tasks[group.id]?.length || remaining[group.id])
    : groups;

  useLayoutEffect(() => {
    setGroups(taskGroups);
    setTasks(groupedTasks, remainingTasks, openedTask);
  }, [taskGroups, groupedTasks, remainingTasks, openedTask, setGroups, setTasks]);

  useEffect(() => {
    return initProjectWebSocket(project);
  }, []);

  const onDragEnd = ({ source, destination }: DropResult) => {
    if (
      !destination ||
      (source.droppableId === destination.droppableId && source.index === destination.index)
    ) {
      return;
    }
    if (source.droppableId.includes('tasks') && destination.droppableId.includes('tasks')) {
      // Pending archives can shift the visible indices away from the stored order.
      const position = (location: typeof source) => {
        const group = Number(location.droppableId.split('-')[1]);
        const item = tasks[group]?.[location.index];
        const stored = storedTasks[group] ?? [];
        const index = item ? stored.findIndex(task => task.id === item.id) : stored.length;
        return { ...location, index };
      };
      source = position(source);
      destination = position(destination);
      if (source.index < 0 || destination.index < 0) return;
      if (source.droppableId === destination.droppableId) {
        reorderTask(source, destination);
      } else {
        moveTask(source, destination);
      }
    } else {
      const groupIndex = (index: number) =>
        storedGroups.findIndex(group => group.id === visibleGroups[index]?.id);
      reorderGroup(groupIndex(source.index), groupIndex(destination.index));
    }
  };

  return (
    <TaskSelection key={url}>
      <Header openDrawer={drawer.open} />
      <BulkActions tasks={tasks} />

      {can('create task') && <CreateTaskDrawer />}
      <EditTaskDrawer tasks={allTasks} />

      <Grid
        columns={12}
        gap='lg'
        mt='lg'
        className={`${tasksView}-view`}
      >
        <Grid.Col span={12}>
          {route().params.archived ? (
            <ArchivedItems
              groups={groups}
              tasks={tasks}
            />
          ) : !visibleGroups.length && hasFilters ? (
            <EmptyResult
              title='No tasks found'
              subtitle='Try changing your filters.'
            />
          ) : (
            <DragDropContext onDragEnd={onDragEnd}>
              {tasksView === 'list' ? (
                <TaskList
                  key={url}
                  groups={visibleGroups}
                  tasks={tasks}
                  remaining={remaining}
                />
              ) : (
                <Droppable
                  droppableId='groups'
                  direction='horizontal'
                  type='group'
                >
                  {provided => (
                    <div
                      className={classes.viewport}
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                    >
                      <div className={classes.columns}>
                        {visibleGroups.map((group, index) => (
                          <TaskGroup
                            key={group.id}
                            index={index}
                            group={group}
                            tasks={tasks[group.id] || []}
                            remaining={remaining[group.id] ?? 0}
                          />
                        ))}
                        {provided.placeholder}
                        {can('create task group') && (
                          <Button
                            leftSection={<IconPlus size={14} />}
                            variant='transparent'
                            size='sm'
                            className={classes.addGroup}
                            radius='md'
                            onClick={CreateTasksGroupModal}
                            style={{ flexShrink: 0 }}
                          >
                            Add group
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </Droppable>
              )}
            </DragDropContext>
          )}
        </Grid.Col>
        <FiltersDrawer
          opened={filtersOpen}
          onClose={drawer.close}
        />
      </Grid>
    </TaskSelection>
  );
};

TasksIndex.layout = (page: React.ReactNode) => <Layout>{page}</Layout>;

export default TasksIndex;
