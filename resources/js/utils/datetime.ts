import dayjs from 'dayjs';

export const date = (date: dayjs.ConfigType) => {
  return dayjs(date).format('D. MMM YYYY');
};

export const time = (date: dayjs.ConfigType) => {
  return dayjs(date).format('H:mm') + 'h';
};

export const day = (date: dayjs.ConfigType) => {
  return dayjs(date).format('dddd');
};

export const dateTime = (datetime: dayjs.ConfigType) => {
  return dayjs(datetime).format('D. MMM YYYY H:mm') + 'h';
};

export const diffForHumans = (datetime: dayjs.ConfigType, withoutSuffix = false) => {
  return dayjs(datetime).fromNow(withoutSuffix);
};
