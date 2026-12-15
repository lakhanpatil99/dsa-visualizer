import Head from 'next/head';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import ProgressDashboard from '../src/components/ProgressDashboard';
import ProtectedRoute from '../src/components/ProtectedRoute';

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <Head>
        <title>Learning Dashboard - AlgoMania</title>
        <meta
          name="description"
          content="Manage your AlgoMania learner profile, upload your profile photo, track algorithm mastery, competition milestones, and earned certificates in real time."
        />
      </Head>

      <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1A1916] text-[#24231F] dark:text-[#FFFDF8] transition-colors selection:bg-[#EF592A]/20 selection:text-[#EF592A] overflow-x-clip">
        <Navbar />

        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-9 space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tracking-widest text-[#EF592A] uppercase font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#28533D] dark:bg-[#6EE7B7]" aria-hidden="true" />
                STUDENT WORKSPACE
              </span>
              <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-black tracking-tight leading-none">
                Learning Dashboard.
              </h1>
              <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95] max-w-2xl leading-relaxed">
                Real-time profile management, verified competition milestones, earned credentials, and synchronized algorithm studies.
              </p>
            </div>
          </div>

          <ProgressDashboard />
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  );
}
