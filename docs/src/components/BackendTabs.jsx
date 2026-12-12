import React, { Children, isValidElement } from "react";
import Tabs from "@theme/Tabs";

// Items: <TabItem value="php" label="PHP"> and <TabItem value="go" label="Go">.
// A snippet that only has a PHP item yet renders without a tab bar, so wrapping
// it now doesn't show a lone tab before its Go twin is written.
export default function BackendTabs({ children }) {
    const items = Children.toArray(children).filter(isValidElement);

    if (items.length === 1) {
        return <>{items[0].props.children}</>;
    }

    return (
        <Tabs groupId="backend" queryString>
            {children}
        </Tabs>
    );
}
