import { IconSearch } from '@tabler/icons-react';
import IndexToolbar from '@/components/IndexToolbar';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import useAuthorization from '@/hooks/useAuthorization';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { Center, SimpleGrid } from '@mantine/core';
import ProjectCard from './Index/ProjectCard';

const ProjectsIndex = () => {
  const { items } = usePage().props;
  const { isAdmin } = useAuthorization();

  return (
    <>
      <IndexToolbar
        placeholder='Search projects'
        createLabel='Create project'
        createRoute={can('create project') && 'projects.create'}
        showArchive={isAdmin()}
      />

      {items.length ? (
        <SimpleGrid
          cols={{ base: 1, sm: 2, lg: 3 }}
          mt='lg'
          spacing='lg'
        >
          {items.map(item => (
            <ProjectCard
              item={item}
              key={item.id}
            />
          ))}
        </SimpleGrid>
      ) : (
        <Center mih={400}>
          <EmptyWithIcon
            title='No projects found'
            subtitle='No projects match this view.'
            icon={IconSearch}
          />
        </Center>
      )}
    </>
  );
};

ProjectsIndex.layout = page => <Layout title='Projects'>{page}</Layout>;

export default ProjectsIndex;
