export const prepareColumns = <T extends { visible?: boolean }>(columns: T[]) => {
  return columns.filter(c => c.visible !== false);
};

export const actionColumnVisibility = (name: string) => {
  return (
    (can(`edit ${name}`) && !route().params.archived) ||
    (can(`archive ${name}`) && !route().params.archived) ||
    (can(`restore ${name}`) && route().params.archived)
  );
};
