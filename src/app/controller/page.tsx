"use client";

import { useState } from "react";
import { generateTeachingMaterialFromFile } from "./utils";

export default function ControllerPage() {
    const [file, setFile] = useState<File | null>(null);
    const [result, setResult] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    return (
        <div className="bg-[#222] text-white flex flex-col items-center justify-center h-screen m-0">
            <div className="flex flex-row items-center gap-2 w-full justify-center">
                <input
                    type="file"
                    className="my-2 py-2 px-3 text-base text-white bg-[#333] border border-[#444] rounded-md focus:outline-none"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            // You can handle the file upload here
                            console.log("Selected file:", file);
                            setFile(file);
                        }
                    }}
                />
                <button
                    className={`my-2 px-5 py-2 text-lg rounded-md border-none ${
                        file ? "bg-green-600" : "bg-[#444]"
                    } text-white cursor-pointer ${
                        !file ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                    disabled={!file}
                    onClick={async () => {
                        if (!file) return;
                        // Handle upload logic here
                        console.log("Uploading file:", file);
                        setIsLoading(true);
                        const result = await generateTeachingMaterialFromFile(
                            file
                        );
                        setResult(result);
                        setIsLoading(false);
                        window.opener.postMessage(
                            { type: "controller", action: "script", data: result },
                            "*"
                        );
                    }}
                >
                    Upload
                </button>
            </div>

            <button
                className="my-2 px-5 py-2 text-lg rounded-md border-none bg-[#444] text-white cursor-pointer"
                onClick={() => {
                    console.log(window.opener);
                    window.opener.postMessage(
                        { type: "controller", action: "record" },
                        "*"
                    );
                }}
            >
                Record
            </button>
            <button
                className="my-2 px-5 py-2 text-lg rounded-md border-none bg-[#444] text-white cursor-pointer"
                onClick={() => {
                    console.log(window.opener);
                    window.opener.postMessage(
                        { type: "controller", action: "stop" },
                        "*"
                    );
                }}
            >
                Stop
            </button>
            {isLoading && (
                <div className="w-full max-w-2xl p-4 bg-gray-800 rounded-lg shadow-md">
                    <h2 className="text-xl font-bold mb-4">Generating...</h2>
                </div>
            )}
            {result && !isLoading && (
                <div className="w-full max-w-2xl p-4 bg-gray-800 rounded-lg shadow-md">
                    <h2 className="text-xl font-bold mb-4">Generated Script</h2>
                    <pre
                        className="text-sm whitespace-pre-wrap bg-gray-900 p-4 rounded-lg overflow-auto"
                        style={{ maxHeight: "300px" }}
                    >
                        {result}
                    </pre>
                </div>
            )}
        </div>
    );
}
