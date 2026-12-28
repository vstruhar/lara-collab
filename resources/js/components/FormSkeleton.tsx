import classes from './css/FormModal.module.css';
import { Fieldset, Grid, Group, Skeleton, SimpleGrid, Stack, VisuallyHidden } from '@mantine/core';

function Field({ width = 56, height = 36 }) {
  return (
    <Stack
      gap={6}
      pt={10}
    >
      <Skeleton
        height={12}
        width={width}
      />
      <Skeleton height={height} />
    </Stack>
  );
}

function Pair({ stack = true }) {
  return (
    <SimpleGrid
      cols={stack ? { base: 1, xs: 2 } : 2}
      spacing='md'
    >
      <Field width={72} />
      <Field width={48} />
    </SimpleGrid>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <Fieldset
      legend={
        <Skeleton
          height={12}
          width={72}
        />
      }
    >
      <Stack gap='md'>{children}</Stack>
    </Fieldset>
  );
}

function Fields({ name }: { name: string }) {
  switch (name) {
    case 'user':
    case 'client':
      return (
        <>
          <Grid
            align='center'
            gap='lg'
          >
            <Grid.Col span='content'>
              <Skeleton
                circle
                height={72}
              />
            </Grid.Col>
            <Grid.Col span='auto'>
              <Field width={90} />
              <Skeleton
                height={10}
                width='80%'
                mt={8}
              />
            </Grid.Col>
          </Grid>
          <Pair />
          <Field width={84} />
          {name === 'user' && <Pair />}
          <Skeleton
            height={12}
            width={110}
            mb={10}
            mt={24}
          />
          <Field />
          <Pair />
        </>
      );
    case 'company':
      return (
        <>
          <Field />
          <Field width={112} />
          <Field />
          <Section>
            <Field />
            <Pair stack={false} />
            <Field />
          </Section>
          <Section>
            <Field />
            <Field />
            <Field />
          </Section>
          <Section>
            <Field />
            <Field />
          </Section>
          <Section>
            <Pair stack={false} />
            <Field />
          </Section>
        </>
      );
    case 'project':
      return (
        <>
          <Field />
          <Field width={84} />
          <Field
            width={80}
            height={104}
          />
          <Field width={165} />
          <Field width={144} />
          <Pair />
        </>
      );
    case 'role':
      return (
        <>
          <Field />
          <Skeleton
            width={106}
            height={18}
            mt='xs'
          />
          {[0, 1, 2, 3, 4, 5].map(group => (
            <Section key={group}>
              <Group gap='sm'>
                {[96, 112, 86, 120].map(width => (
                  <Skeleton
                    key={width}
                    width={width}
                    height={32}
                  />
                ))}
              </Group>
            </Section>
          ))}
        </>
      );
    default:
      return (
        <>
          <Field />
          <Field width={44} />
          {name === 'priority' && <Field />}
        </>
      );
  }
}

export default function FormSkeleton({ name }: { name: string }) {
  return (
    <div role='status'>
      <VisuallyHidden>Loading {name} form</VisuallyHidden>
      <Stack
        gap='md'
        aria-hidden='true'
      >
        <Fields name={name} />
      </Stack>
      <Group
        className={classes.footer}
        justify='flex-end'
        gap='sm'
        aria-hidden='true'
      >
        <Skeleton
          width={82}
          height={36}
        />
        <Skeleton
          width={122}
          height={36}
        />
      </Group>
    </div>
  );
}
