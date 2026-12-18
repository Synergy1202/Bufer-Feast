"use client";

import { type FormEvent, startTransition } from "react";

/**
 * React empties a form after every submit to a server action, even one the
 * server refused, so an admin who mistyped one field had to type the whole
 * form again. Submitting through this handler keeps what was typed.
 *
 * Use it beside the action, which still works before the page's JavaScript
 * loads: `<form action={action} onSubmit={keepTyping(action)}>`. Forms still
 * empty themselves after a successful save, by a changed key, by unmounting
 * or by calling reset().
 */
export function keepTyping(action: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => action(data));
  };
}
