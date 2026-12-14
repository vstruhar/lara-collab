import EmptyWithIcon from '@/components/EmptyWithIcon';
import Layout from '@/layouts/MainLayout';
import useTaskFilters from '@/hooks/useTaskFilters';
import { usePage } from '@inertiajs/react';
import { Accordion, Center, Group, Select, Text, Title } from '@mantine/core';
import { IconArrowsSort, IconFolder, IconRocket, IconStarFilled } from '@tabler/icons-react';
import Task from './Task';
import classes from './css/Index.module.css';

const TasksIndex = () => {
  const { projects } = usePage().props;
  const { prioritySort, sortHighToLow, sortLowToHigh, clearPrioritySort } = useTaskFilters();
  const active = projects.filter(project => project.tasks.length);
  const favorites = active.filter(project => project.favorite);
  const opened = (favorites.length ? favorites : active.slice(0, 1)).map(project =>
    String(project.id)
  );
  const sorts = { asc: sortHighToLow, desc: sortLowToHigh, default: clearPrioritySort };

  return (
    <>
      <Group
        justify='space-between'
        mb='lg'
      >
        <Title>Assigned to me</Title>
        <Select
          aria-label='Sort by priority'
          allowDeselect={false}
          leftSection={<IconArrowsSort size={16} />}
          value={prioritySort || 'default'}
          data={[
            { value: 'default', label: 'Default order' },
            { value: 'asc', label: 'Highest priority first' },
            { value: 'desc', label: 'Lowest priority first' },
          ]}
          onChange={value => sorts[value]()}
        />
      </Group>
      {active.length ? (
        <Accordion
          variant='separated'
          radius='md'
          multiple
          defaultValue={opened}
        >
          {active.map(project => (
            <Accordion.Item
              key={project.id}
              value={String(project.id)}
              className={classes.project}
            >
              <Accordion.Control
                icon={
                  project.favorite ? (
                    <IconStarFilled
                      size={19}
                      color='var(--mantine-color-yellow-6)'
                    />
                  ) : (
                    <IconFolder
                      size={19}
                      color='var(--accent)'
                    />
                  )
                }
              >
                <Group gap={8}>
                  <Text fw={600}>{project.name}</Text>
                  <Text
                    size='sm'
                    c='dimmed'
                  >
                    {project.tasks.length}
                  </Text>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                {project.tasks.map(task => (
                  <Task
                    key={task.id}
                    task={task}
                  />
                ))}
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      ) : (
        <Center mih={300}>
          <EmptyWithIcon
            title='All caught up!'
            subtitle='No tasks assigned at the moment'
            icon={IconRocket}
          />
        </Center>
      )}
    </>
  );
};

TasksIndex.layout = page => <Layout title='My tasks'>{page}</Layout>;
export default TasksIndex;
