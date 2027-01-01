// Stands in for the desktop main process's message channel. Runs in the Lynx worker.
export default (_modules, call) => ({
  send(name, data) {
    call(name, data);
  },
});
