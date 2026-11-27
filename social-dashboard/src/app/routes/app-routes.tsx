import { Navigate, Outlet, Route, Routes } from "react-router-dom";

import { routes, type AppRoute } from "./route-config";

function renderRoute(route: AppRoute) {
  const Component = route.component;

  if (!route.children?.length) {
    return (
      <Route key={route.key} path={route.path} element={Component ? <Component /> : <Outlet />} />
    );
  }

  return (
    <Route key={route.key} path={route.path} element={Component ? <Component /> : undefined}>
      {route.defaultChild && <Route index element={<Navigate to={route.defaultChild} replace />} />}
      {route.children.map(renderRoute)}
    </Route>
  );
}

export const AppRoutes = () => {
  return <Routes>{routes.map(renderRoute)}</Routes>;
};
