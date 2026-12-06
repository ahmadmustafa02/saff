import { createContext, useContext } from 'react';

/** True once the launch intro has finished, so screens can play their own entrance after it. */
export const IntroContext = createContext(true);

export function useIntroDone(): boolean {
  return useContext(IntroContext);
}
