import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { loginPath } from '../utils/redirect';

export const PrivateRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth);

  const location = useLocation();

  return isAuthenticated ? children : <Navigate replace to={loginPath(location)} />;
};

export default PrivateRoute;