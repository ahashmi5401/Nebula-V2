// src/redux/store.js
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import docReducer from './features/docSlice';

const storageEngine = storage.default ? storage.default : storage
// Persist the entire IDE workspace state across reloads
const docPersistConfig = {
  key: 'doc',
  storage : storageEngine,
  whitelist: ['metadata', 'files', 'fileContents', 'questions', 'history', 'currentProjectName', 'currentProjectTree', 'expandedFolders'],
};

const rootReducer = combineReducers({
  doc: persistReducer(docPersistConfig, docReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});

export const persistor = persistStore(store);