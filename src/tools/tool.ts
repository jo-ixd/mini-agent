export function tool(name: string, description: string, input: string, run: (value: string) => string | Promise<string>) {
  return {
    type: 'function' as const,
    function: {
      name,
      description,
      parameters: { type: 'object' as const, properties: { [input]: { type: 'string' as const } }, required: [input], additionalProperties: false },
      function: async (args: string) => {
        console.log(`→ ${name} ${args}`);
        try {
          return await run(JSON.parse(args)[input]);
        } catch (error) {
          return `Error: ${error instanceof Error ? error.message : error}`;
        }
      },
    },
  };
}
