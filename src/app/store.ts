import { setupListeners } from '@reduxjs/toolkit/query';
import { configureStore } from "@reduxjs/toolkit";
import { api } from "./api";
import auth, { signedOut } from '@/auth/authSlice';
import { sessionClient } from '@/auth/session';

export const store = configureStore({
    reducer: {
        auth,
        [api.reducerPath]: api.reducer,
    },
    middleware: getDefaultMiddleware =>
        getDefaultMiddleware().concat(api.middleware),
});

setupListeners(store.dispatch);

sessionClient.onExpired(() => { store.dispatch(signedOut()); store.dispatch(api.util.resetApiState()); });

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
