import { EmptyResult } from '@/components/EmptyResult';
import useTaskFilters from '@/hooks/useTaskFilters';
import useTaskGroupsStore from '@/hooks/store/useTaskGroupsStore';
import useTasksStore from '@/hooks/store/useTasksStore';
import usePreferences from '@/hooks/usePreferences';
import useWebSockets from '@/hooks/useWebSockets';
import Layout from '@/layouts/MainLayout';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { usePage } from '@inertiajs/react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { Button, Grid } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useEffect } from 'react';
import { CreateTaskDrawer } from './Drawers/CreateTaskDrawer';
import { EditTaskDrawer } from './Drawers/EditTaskDrawer';
import ArchivedItems from './Index/Archive/ArchivedItems';
import Filters from './Index/Filters';
import FiltersDrawer from './Index/FiltersDrawer';
import Header from './Index/Header';
import CreateTasksGroupModal from './Index/Modals/CreateTasksGroupModal';
import TaskGroup from './Index/TaskGroup';
import classes from './css/Index.module.css';

const TasksIndex = () => {
  const { project, taskGroups, groupedTasks, openedTask } = usePage().props;

  const { groups, setGroups, reorderGroup } = useTaskGroupsStore();
  const { tasks, setTasks, addTask, reorderTask, moveTask } = useTasksStore();
  const { hasFilters } = useTaskFilters();
  const { initProjectWebSocket } = useWebSockets();
  const { tasksView } = usePreferences();

  const [filtersOpen, drawer] = useDisclosure();
  const narrow = useMediaQuery('(max-width: 74.99em)');
  const drawerFilters = narrow || tasksView === 'kanban';
  const visibleGroups = hasFilters ? groups.filter(group => tasks[group.id]?.length) : groups;

  useEffect(() => {
    setGroups(taskGroups);
    setTasks(groupedTasks);
    if (openedTask) addTask(openedTask);
  }, [taskGroups, groupedTasks]);

  useEffect(() => {
    return initProjectWebSocket(project);
  }, []);

  const onDragEnd = ({ source, destination }) => {
    if (!destination) {
      return;
    }
    if (source.droppableId.includes('tasks') && destination.droppableId.includes('tasks')) {
      if (source.droppableId === destination.droppableId) {
        reorderTask(source, destination);
      } else {
        moveTask(source, destination);
      }
    } else {
      const groupIndex = index => groups.findIndex(group => group.id === visibleGroups[index]?.id);
      reorderGroup(groupIndex(source.index), groupIndex(destination.index));
    }
  };

  return (
    <>
      <Header
        drawerFilters={drawerFilters}
        openDrawer={drawer.open}
      />

      {can('create task') && <CreateTaskDrawer />}
      <EditTaskDrawer />

      <Grid
        columns={12}
        gap='lg'
        mt='lg'
        className={`${tasksView}-view`}
      >
        {!route().params.archived ? (
          <Grid.Col span={drawerFilters ? 12 : 9}>
            {visibleGroups.length || !hasFilters ? (
              <>
                <DragDropContext onDragEnd={onDragEnd}>
                  <Droppable
                    droppableId='groups'
                    direction={tasksView === 'list' ? 'vertical' : 'horizontal'}
                    type='group'
                  >
                    {provided => (
                      <div
                        className={classes.viewport}
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                      >
                        {visibleGroups.map((group, index) => (
                          <TaskGroup
                            key={group.id}
                            index={index}
                            group={group}
                            tasks={tasks[group.id] || []}
                          />
                        ))}
                        {provided.placeholder}
                        {!route().params.archived && can('create task group') && (
                          <Button
                            leftSection={<IconPlus size={14} />}
                            variant='transparent'
                            size='sm'
                            mt={14}
                            m={4}
                            radius='xl'
                            onClick={CreateTasksGroupModal}
                            style={{ flexShrink: 0 }}
                          >
                            Add group
                          </Button>
                        )}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              </>
            ) : (
              <EmptyResult
                title='No tasks found'
                subtitle='Try changing your filters.'
              />
            )}
          </Grid.Col>
        ) : (
          <Grid.Col span={drawerFilters ? 12 : 9}>
            <ArchivedItems
              groups={groups}
              tasks={tasks}
            />
          </Grid.Col>
        )}
        {!drawerFilters ? (
          <Grid.Col span={3}>
            <div className={classes.filters}>
              <Filters />
            </div>
          </Grid.Col>
        ) : (
          <FiltersDrawer
            opened={filtersOpen}
            onClose={drawer.close}
          />
        )}
      </Grid>
    </>
  );
};

TasksIndex.layout = page => <Layout>{page}</Layout>;

export default TasksIndex;
