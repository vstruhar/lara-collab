import { Link } from '@inertiajs/react';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { reloadWithQuery } from '@/utils/route';
import ArchivedFilterButton from './ArchivedFilterButton';
import SearchInput from './SearchInput';
import classes from './css/IndexToolbar.module.css';

export default function IndexToolbar({
  placeholder,
  createRoute,
  createLabel,
  showArchive = true,
}) {
  return (
    <div className={classes.toolbar}>
      <SearchInput
        placeholder={placeholder}
        search={search => reloadWithQuery({ search, page: undefined }, true)}
      />
      {showArchive && <ArchivedFilterButton />}
      {createRoute && (
        <Button
          component={Link}
          href={route(createRoute)}
          leftSection={<IconPlus size={16} />}
          aria-label={createLabel}
        >
          <span className={classes.full}>{createLabel}</span>
          <span className={classes.short}>Create</span>
        </Button>
      )}
    </div>
  );
}
