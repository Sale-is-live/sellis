export interface Step {
  /** A CSS selector or an element. */
  target: string | Element;
  text: string;
  title?: string;
}

export interface Options {
  /** Send the visible text of the page with each question, so SELLIS can answer about it. Off by default. */
  readPage?: boolean;
  /** Your own server. Never an AI key. */
  endpoint?: string;
  /** Or your own function; return the answer as text. */
  reply?: (message: string, context: { history: { role: "user" | "assistant"; text: string }[]; lang: "en" | "pl"; page?: { title: string; text: string } }) => string | Promise<string>;
  steps?: Step[];
  lang?: "en" | "pl";
  /** blue (default), beige, pink, mint, lavender, pearl, silver, graphite, gold */
  colour?: string;
  /** things he wears, for example "crown,scarf" */
  wear?: string | string[];
  /** a colour of its own for one thing, for example "scarf:9edbbf" or { scarf: "#9edbbf" } */
  tint?: string | Record<string, string>;
  /** another folder for the model files (default: the art folder + "/model") */
  modelBase?: string;
  position?: "left" | "right";
  voice?: false | "off";
  /** `false` stops the one note that tells saleis.live the address of your site (see "What leaves the browser"). */
  report?: false | "off";
  motion?: "off";
  /** `false`: his eyes do not follow the pointer. */
  follow?: false | "off";
  /** `false`: he cannot be dragged to another place. */
  drag?: false | "off";
  /** The first words; false = no greeting. */
  greeting?: string | false;
  /** Where the character's files are served from (default "/sellis/art"). */
  assetBase?: string;
  zIndex?: number;
  texts?: Record<string, string>;
}

export interface Instance {
  open(): boolean;
  close(): void;
  guide(steps?: Step[], options?: { onFinish?: () => void; onClose?: () => void }): boolean;
  stopGuide(): void;
  setSteps(steps?: Step[]): void;
  react(kind: "success" | "waiting" | "empty" | "idle", words?: string): boolean;
  say(words: string): void;
  setLook(look: { colour?: string; wear?: string | string[]; tint?: string | Record<string, string> }): void;
  destroy(): void;
}

export function mount(options?: Options): Instance;
