import { type FC, ReactNode } from "react";
import scss from "./Layout.module.scss";

interface ILayoutProps {
  children: ReactNode;
}

const Layout: FC<ILayoutProps> = ({ children }) => {
  return (
    <div className={scss.Layout}>
      <main>{children}</main>
    </div>
  );
};

export default Layout;
