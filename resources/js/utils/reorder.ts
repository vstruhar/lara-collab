import cloneDeep from 'lodash/cloneDeep';

export const reorder = <T>(list: T[], startIndex: number, endIndex: number) => {
  const result = Array.from(list);
  const [removed] = result.splice(startIndex, 1);
  result.splice(endIndex, 0, removed);

  return result;
};

export const move = <T extends { group_id: number }>(
  tasks: Record<number, T[]>,
  sourceGroupId: number,
  destinationGroupId: number,
  sourceIndex: number,
  destinationIndex: number
) => {
  const sourceClone = cloneDeep(tasks[sourceGroupId]);
  const destClone = Array.from(tasks[destinationGroupId] || []);
  const [removed] = sourceClone.splice(sourceIndex, 1);

  removed.group_id = destinationGroupId;

  destClone.splice(destinationIndex, 0, removed);

  const result: Record<number, T[]> = {};

  result[sourceGroupId] = sourceClone;
  result[destinationGroupId] = destClone;

  return result;
};
