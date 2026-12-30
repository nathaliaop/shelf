type SaveFile = (name: string, text: string) => Promise<void>;

/** Hosts that block ordinary downloads plug their own way of saving in here. */
let save: SaveFile = async (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
export const setFileSaver = (saver: SaveFile): void => void (save = saver);
export const saveFile: SaveFile = (name, text) => save(name, text);
