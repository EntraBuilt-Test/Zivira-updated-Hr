import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ proxy: string[] }> }) {
  return proxyRequest(req, await params);
}
export async function GET(req: NextRequest, { params }: { params: Promise<{ proxy: string[] }> }) {
  return proxyRequest(req, await params);
}
export async function PUT(req: NextRequest, { params }: { params: Promise<{ proxy: string[] }> }) {
  return proxyRequest(req, await params);
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ proxy: string[] }> }) {
  return proxyRequest(req, await params);
}
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ proxy: string[] }> }) {
  return proxyRequest(req, await params);
}
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,HEAD,PUT,PATCH,POST,DELETE",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

async function proxyRequest(req: NextRequest, params: { proxy: string[] }) {
  const url = new URL(req.url);
  const backendUrl = `https://zivira-backend-swagger-ui.onrender.com/api/${params.proxy.join("/")}${url.search}`;
  
  const headers = new Headers(req.headers);
  headers.delete("host");
  headers.delete("origin");
  headers.delete("referer");
  // Some Node versions fail if connection header is kept
  headers.delete("connection");

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.blob() : undefined;

  console.log(`[PROXY] ${req.method} ${backendUrl}`);
  console.log(`[PROXY] Auth Header: ${headers.get("authorization")}`);

  try {
    const response = await fetch(backendUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
    });

    const responseHeaders = new Headers(response.headers);
    responseHeaders.set("access-control-allow-origin", "*");
    
    return new NextResponse(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error: any) {
    return NextResponse.json({ error: { message: error.message } }, { status: 500 });
  }
}
