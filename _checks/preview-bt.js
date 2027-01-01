/* Offline preview only. Each document gets a fresh discussion on load. */
(() => {
  'use strict';
  window.montanaPreview = true;

  const records = new Map();
  const subscribers = new Map();
  function report(topic) {
    const docs = [...records.values()]
      .filter(row => row.docKey === topic)
      .map(row => ({id: row.id, data: () => ({...row})}));
    for (const callback of subscribers.get(topic) || []) callback(docs);
  }
  const collection = {
    where(field, operator, topic) {
      if (field !== 'docKey' || operator !== '==') throw new Error('Unexpected preview query');
      return {
        onSnapshot(callback) {
          if (!subscribers.has(topic)) subscribers.set(topic, new Set());
          const listeners = subscribers.get(topic);
          listeners.add(callback);
          queueMicrotask(() => report(topic));
          return () => listeners.delete(callback);
        }
      };
    },
    doc(id) {
      return {
        async set(value) {
          records.set(id, {...value, id});
          report(value.docKey);
        }
      };
    },
    add(value) {
      return this.doc('preview-' + records.size).set(value);
    }
  };
  const user = {uid: 'preview', isAnonymous: true};
  const auth = {
    currentUser: user,
    onAuthStateChanged(callback) { queueMicrotask(() => callback(user)); },
    async signInAnonymously() { return {user}; }
  };
  window.firebase = {
    apps: [],
    initializeApp() { this.apps.push({}); },
    auth: () => auth,
    firestore: () => ({collection: () => collection})
  };
  firebase.firestore.FieldValue = {
    serverTimestamp: () => ({toMillis: Date.now, toDate: () => new Date()})
  };
})();
