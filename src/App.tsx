import React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { GlobalContextProviders } from "../components/_globalContextProviders";
import AccountPage from "../pages/account";
import accountLayout from "../pages/account.pageLayout";
import HistoryPage from "../pages/history";
import historyLayout from "../pages/history.pageLayout";
import LoginPage from "../pages/login";
import loginLayout from "../pages/login.pageLayout";
import RegisterPage from "../pages/register";
import registerLayout from "../pages/register.pageLayout";
import TechniquePage from "../pages/technique.$techniqueKey";
import techniqueLayout from "../pages/technique.$techniqueKey.pageLayout";
import IndexPage from "../pages/_index";
import indexLayout from "../pages/_index.pageLayout";

type Shell = React.ComponentType<{ children: React.ReactNode }>;

function withLayout(layouts: readonly Shell[], Page: React.ComponentType) {
  return function LaidOutPage() {
    return layouts.reduceRight<React.ReactNode>((child, Layout) => <Layout>{child}</Layout>, <Page />);
  };
}

const Home = withLayout(indexLayout as readonly Shell[], IndexPage);
const Technique = withLayout(techniqueLayout as readonly Shell[], TechniquePage);
const History = withLayout(historyLayout as readonly Shell[], HistoryPage);
const Account = withLayout(accountLayout as readonly Shell[], AccountPage);
const Login = withLayout(loginLayout as readonly Shell[], LoginPage);
const Register = withLayout(registerLayout as readonly Shell[], RegisterPage);

export function App() {
  return (
    <BrowserRouter>
      <GlobalContextProviders>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/technique/:techniqueKey" element={<Technique />} />
          <Route path="/history" element={<History />} />
          <Route path="/account" element={<Account />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </GlobalContextProviders>
    </BrowserRouter>
  );
}
