import React from "react";
import { Link } from "react-router-dom";

interface MenuItemData {
    name: string;
    children: MenuItemData[];
    path: string | null;
}

const menu_paths: MenuItemData[] = [
    {name: "Articles", children: [], path: "/articles"},
]

export default function() {    
    const [expanded_menu, setExpandedMenu] = React.useState(menu_paths[0].name);

    return <ul className="nav-menu">
        <li>
            <Link to="/"><i className="fa-solid fa-home"></i></Link>
        </li>
        {menu_paths.map(menu => {
            return <MenuItem key={menu.name} menu={menu} expand={expanded_menu === menu.name}/>
        })}
    </ul>
}

function MenuItem(props: {menu: MenuItemData, expand: boolean}) {
    if (props.menu.path === null) {
        return <></>;
    }

    return <li>
        <Link to={props.menu.path}>{props.menu.name}</Link>
    </li>
}
