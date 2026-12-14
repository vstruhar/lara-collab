import { Stack, Text } from '@mantine/core';

export default function EmptyWithIcon({
  title,
  subtitle,
  icon: Icon,
  titleFontSize = 18,
  subtitleFontSize = 14,
  iconSize = 36,
}) {
  return (
    <Stack
      gap={4}
      align='center'
      ta='center'
      py='lg'
    >
      <Icon
        size={iconSize}
        stroke={1.5}
        color='var(--mantine-color-dimmed)'
      />
      <Text
        fz={titleFontSize}
        fw={600}
        mt={8}
      >
        {title}
      </Text>
      <Text
        fz={subtitleFontSize}
        c='dimmed'
      >
        {subtitle}
      </Text>
    </Stack>
  );
}
