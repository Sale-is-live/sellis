// React wrapper. <Sellis endpoint="/api/sellis" steps={steps} onReady={(sellis) => ...} />
// It draws nothing inside your tree: SELLIS floats over the page.
import { useEffect, useRef } from "react";
import { mount } from "./dist/sellis.mjs";

export function Sellis({ onReady, steps, ...options }) {
  const instance = useRef(null);
  const latest = useRef({ options, steps, onReady });
  latest.current = { options, steps, onReady };
  const { endpoint, lang, colour, wear, tint, modelBase, position, voice, motion, follow, drag, greeting, assetBase, readPage } = options;

  useEffect(() => {
    const { options: now, steps: list, onReady: ready } = latest.current;
    const sellis = mount({ ...now, steps: list });
    instance.current = sellis;
    ready?.(sellis);
    return () => {
      instance.current = null;
      sellis.destroy();
    };
  }, [endpoint, lang, colour, wear, tint, modelBase, position, voice, motion, follow, drag, greeting, assetBase, readPage]);

  // steps are usually a fresh array on every render: update them without remounting
  useEffect(() => {
    instance.current?.setSteps(steps);
  }, [steps]);

  return null;
}
