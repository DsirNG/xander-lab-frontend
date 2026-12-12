import React from "react";
import { isLoggedIn } from "@features/auth";
import { useLandingTheme } from "../hooks/useLandingTheme";
import HomeNavbar from "../components/HomeNavbar";
import HomeHero from "../components/HomeHero";
import HomeAgentShowcase from "../components/HomeAgentShowcase";
import HomeCreatorBento from "../components/HomeCreatorBento";
import HomeArchitectureSection from "../components/HomeArchitectureSection";
import HomeFooter from "../components/HomeFooter";

const HomePage = () => {
    const isAuthenticated = isLoggedIn();
    const { theme, toggleTheme } = useLandingTheme();

    return (
        <div className="min-h-screen bg-canvas text-ink">
            <HomeNavbar isAuthenticated={isAuthenticated} />
            <main>
                <HomeHero isAuthenticated={isAuthenticated} />
                <HomeAgentShowcase />
                <HomeCreatorBento />
                <HomeArchitectureSection />
            </main>
            <HomeFooter theme={theme} onToggleTheme={toggleTheme} />
        </div>
    );
};

export default HomePage;
