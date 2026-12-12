import React from "react";
import Tabs from "@theme/Tabs";

// Items: <TabItem value="react" label="React"> and <TabItem value="vue" label="Vue">.
export default function FrontendTabs({ children }) {
    return (
        <Tabs groupId="frontend" queryString>
            {children}
        </Tabs>
    );
}
