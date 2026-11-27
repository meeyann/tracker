/* RE:ESG 마음루틴 v3.0.1-beta · IndexedDB 저장 */
(() => {
  'use strict';

  const M = ReesgModel;
  const NAME = 'reesg_mindroutine_v3';
  const TABLE = 'app';
  const ID = 'state';
  let opening;

  function db() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      const open = indexedDB.open(NAME, 1);
      let blocked = false;
      open.onupgradeneeded = () => open.result.createObjectStore(TABLE);
      open.onerror = () => reject(open.error);
      open.onblocked = () => {
        blocked = true;
        reject(new Error('다른 탭이 저장소를 사용 중이에요. 마음루틴 탭을 닫고 다시 열어 주세요.'));
      };
      open.onsuccess = () => {
        const database = open.result;
        if (blocked) {
          database.close();
          return;
        }
        database.onversionchange = () => { database.close(); opening = null; };
        database.onclose = () => { opening = null; };
        resolve(database);
      };
    }).catch(error => {
      opening = null;
      throw error;
    });
    return opening;
  }

  async function transaction(change = null) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(TABLE, change ? 'readwrite' : 'readonly');
      const table = tx.objectStore(TABLE);
      let result;
      let cause;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(cause || tx.error || new Error('저장을 완료하지 못했습니다.'));
      const read = table.get(ID);
      read.onsuccess = () => {
        try {
          const current = read.result || M.emptyState();
          result = change ? change(current) : current;
          if (change && result !== current) {
            M.checkCapacity(result);
            table.put(result, ID);
          }
        } catch (error) {
          cause = error;
          tx.abort();
        }
      };
    });
  }

  function legacyRaw() {
    return localStorage.getItem(M.LEGACY_KEY);
  }

  async function initialize() {
    const state = await transaction();
    if (state.migration) return { state, legacyError: null };
    let prepared;
    try {
      prepared = M.prepareMigration(legacyRaw());
    } catch (error) {
      return { state, legacyError: error };
    }
    if (!prepared.sourceCount && prepared.status === 'empty') return { state, legacyError: null };
    try {
      const next = await transaction(latest => latest.migration ? latest : M.mergeLegacy(latest, prepared));
      return { state: next, legacyError: null };
    } catch (error) {
      return { state, legacyError: error };
    }
  }

  function reimport() {
    const prepared = M.prepareMigration(legacyRaw());
    return transaction(current => M.mergeLegacy(current, prepared));
  }

  function wipe() {
    return transaction(() => M.emptyState(M.migrationSummary('blocked')));
  }

  globalThis.ReesgStore = Object.freeze({ load: transaction, update: transaction, initialize, reimport, wipe, legacyRaw });
})();
