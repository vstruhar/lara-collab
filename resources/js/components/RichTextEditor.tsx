import type { Named } from '@/types';
import type { BoxProps } from '@mantine/core';
import { usePage } from '@inertiajs/react';
import { useComputedColorScheme } from '@mantine/core';
import { RichTextEditor as Editor, Link } from '@mantine/tiptap';
import Highlight from '@tiptap/extension-highlight';
import Mention from '@tiptap/extension-mention';
import { Placeholder } from '@tiptap/extensions';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import EmojiControl from './RichTextEditor/EmojiControl';
import suggestion from './RichTextEditor/Mention/suggestion';
import classes from './css/RichTextEditor.module.css';

export type EditorHandle = { setContent: (content: string) => void };
type EditorProps = BoxProps & {
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  content?: string;
  height?: number | string;
  readOnly?: boolean;
  fill?: boolean;
};
const RichTextEditor = forwardRef<EditorHandle, EditorProps>(function RichTextEditor(
  {
    onChange,
    onFocus,
    onBlur,
    placeholder,
    content,
    height = 200,
    readOnly = false,
    fill = false,
    ...props
  },
  ref
) {
  const { project, usersWithAccessToProject } = usePage<{
    project: Named;
    usersWithAccessToProject?: Named[];
  }>().props;
  const pickerRef = useRef<HTMLDivElement>(null);

  // The picker lives in a portal. Moving focus to its search field should not save the draft.
  const isInternalFocusChange = ({ currentTarget, relatedTarget }: React.FocusEvent) =>
    relatedTarget instanceof Node &&
    (currentTarget.contains(relatedTarget) || pickerRef.current?.contains(relatedTarget));

  const editor = useEditor({
    editable: !readOnly,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ link: false }),
      Link,
      Highlight,
      Placeholder.configure({ placeholder }),
      Mention.configure({
        HTMLAttributes: {
          class: 'mention',
        },
        suggestion: suggestion(project.id, usersWithAccessToProject),
      }),
    ],
    content,
    onUpdate({ editor }) {
      onChange(editor.getHTML());
    },
  });

  useImperativeHandle(ref, () => ({
    setContent(content) {
      editor.commands.setContent(content, { emitUpdate: false });
    },
  }));

  const computedColorScheme = useComputedColorScheme();

  return (
    <Editor
      editor={editor}
      {...props}
      onFocus={event => {
        if (!readOnly && !isInternalFocusChange(event)) onFocus?.();
      }}
      onBlur={event => {
        if (!readOnly && !isInternalFocusChange(event)) onBlur?.();
      }}
      className={fill ? classes.fill : props.className}
    >
      <Editor.Toolbar
        sticky
        stickyOffset={60}
      >
        <Editor.ControlsGroup>
          <Editor.Bold />
          <Editor.Italic />
          <Editor.Underline />
          <Editor.Strikethrough />
          <Editor.Highlight />
        </Editor.ControlsGroup>

        <Editor.ControlsGroup>
          <Editor.BulletList />
          <Editor.OrderedList />
        </Editor.ControlsGroup>

        <Editor.ControlsGroup>
          <Editor.Link />
          <Editor.Unlink />
          {!readOnly && <EmojiControl pickerRef={pickerRef} />}
        </Editor.ControlsGroup>

        <Editor.ControlsGroup>
          <Editor.Code />
          <Editor.Blockquote />
        </Editor.ControlsGroup>
      </Editor.Toolbar>

      <Editor.Content
        bg={computedColorScheme === 'dark' ? 'dark.6' : 'white'}
        className={classes.content}
        style={{ '--rich-text-editor-height': `${height}px` }}
      />
    </Editor>
  );
});

export default RichTextEditor;
