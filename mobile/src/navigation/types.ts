import { NavigatorScreenParams } from "@react-navigation/native";

import { AnalysisRecord } from "../types";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Scan: undefined;
  History: undefined;
  Compare: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  Result: { analysisId: number; initialRecord?: AnalysisRecord };
};
