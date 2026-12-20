const path = require("path");
const webpack = require("webpack");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const zlib = require("zlib");
const CompressionPlugin = require("compression-webpack-plugin");
const web_template = require("../web/index.html");
const nodeExternals = require("webpack-node-externals");

const production = process.env.NODE_ENV === "production"
const root = path.resolve(__dirname, "..");

const compressible = /\.(js|css|html|svg|json|glb|ttf|eot)$/;

const postcss_options = {
    postcssOptions: {
        plugins: [
            [
                "postcss-preset-env"
            ]
        ]
    }
}

const module_rules = [
    {
        test: /\.css$/i,
        use: [
            MiniCssExtractPlugin.loader,
            "css-loader",
            {
                loader: "postcss-loader",
                options: postcss_options
            }
        ]
    },
    {
        test: /\.s[ac]ss$/i,
        use: [
            MiniCssExtractPlugin.loader,
            "css-loader",
            {
                loader: "postcss-loader",
                options: postcss_options
            },
            "resolve-url-loader",
            {
                loader: "sass-loader",
                options: { sourceMap: true }
            }
            
        ]
    },
    {
        test: /\.(woff(2)?|ttf|eot|svg)?$/,
        type: "asset/resource",
        generator: {
            filename: "fonts/[hash][ext][query]"
        }
    },
    {
        test: /\.(wg|gl)sl$/i,
        loader: "raw-loader",
        options: {
            esModule: false
        }
    }
];

const common_config = {
    mode: production
        ? "production"
        : "development",
    devtool: production ? false : "inline-source-map",
    module: {
        rules: module_rules
    },
    resolve: {
        extensions: [".tsx", ".ts", ".js"],
        alias: {
            common: path.resolve(root, "common"),
            desktop: path.resolve(root, "desktop"),
            mobile: path.resolve(root, "mobile"),
            server: path.resolve(root, "server"),
            web: path.resolve(root, "web"),
        }
    },
    plugins: [
        new MiniCssExtractPlugin({
            filename: "index.[contenthash].css",
            chunkFilename: "[name].[contenthash].css"
        })
    ],
    externals: {
        knex: "knex",
        express: "express"
    }
}

const web_config = {...common_config, ...{
    entry: "./web/index.ts",
    name: "web",
    output: {
        path: path.resolve(root, "dist", "web"),
        publicPath: "/",
        filename: "index.[contenthash].js",
        chunkFilename: "[name].[contenthash].js"
    },
    module: {
        rules: [...module_rules,
            {
                test: /\.tsx?$/,
                use: {
                    loader: "ts-loader",
                    options: {
                        compilerOptions: {
                            target: "es2020",
                            module: "esnext",
                            moduleResolution: "bundler",
                        }
                    }
                },
                exclude: /node_modules/,
            },
        ]
    },
    plugins: [...common_config.plugins, ...[
        new HtmlWebpackPlugin({
            templateContent: web_template,
            filename: "index.html"
        }),
        new CopyPlugin({
            patterns: [
                { from: "assets/**/*.glb", to: "" },
                { from: "assets/**/*.png", to: "" },
                { from: "assets/**/*.jpg", to: "" },
                { from: "assets/**/*.json", to: "" },
                { from: "assets/**/*.webp", to: "" },
            ]
        }),
        new webpack.DefinePlugin({
            __PRODUCTION__: JSON.stringify(production)
        })
    ], ...(production ? [
        new CompressionPlugin({
            filename: "[path][base].gz",
            algorithm: "gzip",
            test: compressible,
            compressionOptions: { level: 9 },
            threshold: 1024,
            minRatio: 0.8,
        }),
        new CompressionPlugin({
            filename: "[path][base].br",
            algorithm: "brotliCompress",
            test: compressible,
            compressionOptions: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } },
            threshold: 1024,
            minRatio: 0.8,
        }),
    ] : [])],
    devServer: {
        static: {
          directory: path.join(__dirname, "..", "dist"),
        },
        compress: true,
        port: 8001,
    }
}}

const server_config = {...common_config, ...{
    entry: "./server/index.ts",
    target: "node",
    name: "server",
    module: {
        rules: [...module_rules,
            {
                test: /\.tsx?$/,
                use: {
                    loader: "ts-loader",
                    options: {
                        compilerOptions: {
                            target: "es2020",
                            module: "esnext",
                            sourceMap: true
                        },
                    }
                },
                exclude: /node_modules/,
            },
        ]
    },
    output: {
        path: path.resolve(root, "dist", "server"),
        filename: "index.js",
        devtoolModuleFilenameTemplate: "[absolute-resource-path]",
    },
    plugins: [...common_config.plugins, ...[
        new CopyPlugin({
            patterns: [
                { from: "config.json", to: "dist/config.json" },
                { from: "knexfile.js", to: "dist/knexfile.js" },
            ]
        }),
        new webpack.DefinePlugin({
            __PRODUCTION__: JSON.stringify(production)
        })
    ]],
    externals: [
        nodeExternals({ allowlist: [/\.(css|scss|sass)$/] }),
        {'./knexfile.js': 'commonjs ../knexfile.js'}
    ]
}}

module.exports = [
    web_config, server_config
]