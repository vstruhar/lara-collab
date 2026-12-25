import { Center, Loader, Popover, useComputedColorScheme } from '@mantine/core';
import { RichTextEditor, useRichTextEditorContext } from '@mantine/tiptap';
import { IconMoodSmile } from '@tabler/icons-react';
import { lazy, Suspense, useState } from 'react';
import classes from '../css/RichTextEditor.module.css';

const EmojiPicker = lazy(() => import('emoji-picker-react'));

export default function EmojiControl({
  pickerRef,
}: {
  pickerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { editor } = useRichTextEditorContext();
  const [opened, setOpened] = useState(false);
  const colorScheme = useComputedColorScheme();

  function closePicker() {
    setOpened(false);
    editor?.commands.focus();
  }

  function insertEmoji({ emoji }: { emoji: string }) {
    editor?.chain().focus().insertContent(emoji).run();
    setOpened(false);
  }

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      trapFocus
      closeOnEscape={false}
      width='min(340px, calc(100vw - 20px))'
      middlewares={{ flip: true, shift: { crossAxis: true, padding: 10 } }}
    >
      <Popover.Target>
        <RichTextEditor.Control
          aria-label='Insert emoji'
          title='Insert emoji'
          disabled={!editor?.isEditable}
          onClick={() => (opened ? closePicker() : setOpened(true))}
        >
          <IconMoodSmile size={16} />
        </RichTextEditor.Control>
      </Popover.Target>
      <Popover.Dropdown
        ref={pickerRef}
        className={classes.emojiDropdown}
        p={0}
        onFocusCapture={event => {
          // Mantine checks the focused element before closing the task drawer on Escape.
          event.target.setAttribute('data-mantine-stop-propagation', 'true');
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.defaultPrevented) closePicker();
        }}
      >
        <Suspense
          fallback={
            <Center h='100%'>
              <Loader
                size='sm'
                aria-label='Loading emoji'
              />
            </Center>
          }
        >
          <EmojiPicker
            colorScheme={colorScheme}
            width='100%'
            height='100%'
            previewConfig={{ showPreview: false }}
            onEmojiClick={insertEmoji}
          />
        </Suspense>
      </Popover.Dropdown>
    </Popover>
  );
}
