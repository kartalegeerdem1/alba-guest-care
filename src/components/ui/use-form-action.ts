"use client";
import { useActionState, startTransition, type FormEvent } from "react";

/**
 * Like useActionState, but submits via onSubmit instead of <form action>.
 * React 19 resets a form after an action completes, which desynchronises
 * controlled <select> elements (the DOM shows the first option while state
 * keeps the chosen one). Forms with controlled fields use this hook instead.
 */
export function useFormAction<S>(action: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  const [state, dispatch, pending] = useActionState<S, FormData>(action as (prev: Awaited<S>, fd: FormData) => Promise<S>, initial as Awaited<S>);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return [state as S, onSubmit, pending] as const;
}
