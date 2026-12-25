import type { FormDataType, Method, UseFormSubmitOptions, FormDataKeys } from '@inertiajs/core';
import { useForm as useInertiaForm } from '@inertiajs/react';
import isObject from 'lodash/isObject';

export default function useForm<T extends FormDataType<T>>(method: Method, url: string, data: T) {
  const form = useInertiaForm(method, url, data);

  const submit = (e: React.SyntheticEvent, props?: UseFormSubmitOptions) => {
    e.preventDefault();

    form.submit({
      preserveScroll: false,
      onError: () => {
        document.querySelector('[data-error="true"]')?.scrollIntoView({ behavior: 'smooth' });
      },

      ...props,
    });
  };

  function updateValue(data: Partial<T>): void;
  function updateValue<K extends keyof T & string>(field: K, value: T[K]): void;
  function updateValue(field: Partial<T> | string, value?: T[keyof T]) {
    if (isObject(field)) {
      form.setData(field);
      form.clearErrors();
      return;
    }

    // Inertia's setData(key, value) deep-clones the whole form. Unchanged arrays
    // then look new, and effects that watch them run again and reset the form.
    form.setData(current => ({
      ...current,
      [field]: value,
    }));
    form.clearErrors(field as FormDataKeys<T>);
  }

  return [form, submit, updateValue] as const;
}
