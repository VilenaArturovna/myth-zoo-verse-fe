import './App.css'
import {router} from "./app/router.tsx";
import {RouterProvider} from "react-router";

export default function App() {
    return <RouterProvider router={router} />;
}
