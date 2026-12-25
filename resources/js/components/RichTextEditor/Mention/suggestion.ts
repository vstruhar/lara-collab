import type { SuggestionOptions, SuggestionProps } from '@tiptap/suggestion';
import type { MentionHandle } from './MentionList';
import type { Instance } from 'tippy.js';
import { ReactRenderer } from '@tiptap/react';
import axios from 'axios';
import tippy from 'tippy.js';
import MentionList from './MentionList';

const suggestion = {
  projectId: null as string | null,
  users: [] as string[],

  fetchItems: () => {
    if (suggestion.projectId === route().params.project && suggestion.users.length > 0) {
      return;
    }
    axios
      .get<{ mentionProjectUsers: string[] }>(route('dropdown.values'), {
        params: { projectId: route().params.project, mentionProjectUsers: true },
      })
      .then(({ data }) => {
        suggestion.users = data.mentionProjectUsers;
        suggestion.projectId = route().params.project;
      })
      .catch(e => console.error('Failed to fetch users for mention feature', e));
  },

  items: ({ query }: { query: string }) => {
    return suggestion.users
      .filter(item => item.toLowerCase().startsWith(query.toLowerCase()))
      .slice(0, 7);
  },

  render: (): ReturnType<NonNullable<SuggestionOptions<string, { id: string }>['render']>> => {
    let component: ReactRenderer<MentionHandle, SuggestionProps<string, { id: string }>>;
    let popup: Instance[];

    suggestion.fetchItems();

    return {
      onStart: props => {
        component = new ReactRenderer(MentionList, {
          props,
          editor: props.editor,
        });

        if (!props.clientRect) {
          return;
        }

        popup = tippy('body', {
          getReferenceClientRect: () => props.clientRect?.() ?? new DOMRect(),
          appendTo: () => document.body,
          content: component.element,
          showOnCreate: true,
          interactive: true,
          trigger: 'manual',
          placement: 'bottom-start',
        });
      },

      onUpdate(props) {
        component.updateProps(props);

        if (!props.clientRect) {
          return;
        }

        popup?.[0]?.setProps({
          getReferenceClientRect: () => props.clientRect?.() ?? new DOMRect(),
        });
      },

      onKeyDown(props) {
        if (props.event.key === 'Escape') {
          popup?.[0]?.hide();

          return true;
        }

        return component.ref?.onKeyDown(props) ?? false;
      },

      onExit() {
        if (popup?.[0]?.popperInstance) popup?.[0]?.destroy();
        component.destroy();
      },
    };
  },
};

export default suggestion;
