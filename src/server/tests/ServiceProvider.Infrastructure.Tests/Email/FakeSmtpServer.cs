using System.Net;
using System.Net.Sockets;
using System.Text;

namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>
/// A minimal SMTP server on a free loopback port that answers every command with success except <c>RCPT TO</c>,
/// which gets the given reply. Lets a test see how the sender handles a server that repeats the address in its error text.
/// </summary>
internal sealed class FakeSmtpServer : IDisposable
{
    private readonly TcpListener listener = new(IPAddress.Loopback, 0);
    private readonly string recipientReply;
    private readonly Task serving;

    public FakeSmtpServer(string recipientReply)
    {
        this.recipientReply = recipientReply;
        listener.Start();
        Port = ((IPEndPoint)listener.LocalEndpoint).Port;
        serving = ServeAsync();
    }

    public int Port { get; }

    public void Dispose()
    {
        listener.Stop();
        try
        {
            serving.Wait(TimeSpan.FromSeconds(5));
        }
        catch (AggregateException)
        {
            // The listener was stopped while waiting for a client; nothing to report.
        }
    }

    private async Task ServeAsync()
    {
        try
        {
            using var client = await listener.AcceptTcpClientAsync();
            var stream = client.GetStream();
            using var reader = new StreamReader(stream, Encoding.ASCII);
            using var writer = new StreamWriter(stream, Encoding.ASCII) { AutoFlush = true, NewLine = "\r\n" };

            await writer.WriteLineAsync("220 fake.local ESMTP");
            while (await reader.ReadLineAsync() is { } line)
            {
                if (line.StartsWith("QUIT", StringComparison.OrdinalIgnoreCase))
                {
                    await writer.WriteLineAsync("221 bye");
                    return;
                }

                await writer.WriteLineAsync(line.StartsWith("RCPT", StringComparison.OrdinalIgnoreCase) ? recipientReply : "250 OK");
            }
        }
        catch (Exception exception) when (exception is SocketException or IOException or ObjectDisposedException or InvalidOperationException)
        {
            // The client disconnected or the listener was stopped by Dispose.
        }
    }
}