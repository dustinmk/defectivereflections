
const spector = `<script type="text/javascript" src="https://spectorcdn.babylonjs.com/spector.bundle.js"></script>`

module.exports = ({htmlWebpackPlugin, webpackConfig}) => {
    return `
<!DOCTYPE html>
<html>
<head>
    <title>defectivereflections</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="darkreader-lock">
    <meta charset="utf-8">
    ${process.env.NODE_ENV !== "production" ? spector : ""}
</head>
<body>
    ${htmlWebpackPlugin.tags.bodyTags}
    <div class="app" id="app"></div>
</body>
</html>
`;
}